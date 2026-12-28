import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

import {
	browserLocalStorage,
	browserSessionStorage,
	clearAfterAuthAction,
	clearSettings,
	clearToken,
	readAfterAuthAction,
	readDisconnected,
	readToken,
	readInvertUi,
	readIncludeNaughty,
	readViewerLimit,
	readSplitRatio,
	readView,
	SESSION_KEYS,
	writeAfterAuthAction,
	writeDisconnected,
	writeInvertUi,
	writeIncludeNaughty,
	writeViewerLimit,
	writeSplitRatio,
	writeToken,
	writeView,
	type ViewerLimit,
	type ViewId,
} from '@/lib/storage'
import { DEFAULT_SPLIT } from '@/lib/split'
import { documentTitleForStream, normalizeStreamInput, resolveStreamInput, shareUrl, streamCommitAction, type StreamResolution } from '@/lib/stream-url'
import {
	buildAuthorizeUrl,
	createOauthState,
	expiresAtFromSeconds,
	findJackboxStream,
	gamesFor,
	hasFollowScope,
	listFollowedJackboxStreams,
	oauthStateMatches,
	parseOauthCallback,
	redirectUriForLocation,
	revokeToken,
	TWITCH_CLIENT_ID,
	validateToken,
	VALIDATION_INTERVAL_MS,
	type FollowedJackboxStream,
} from '@/lib/twitch'
import { PHONE_QUERY, startingView } from '@/lib/views'

export const PEEK_MS = 1250

export type PaneId = 'stream' | 'game'

// Backup for scrollend. A timer cannot see a finger held still in a frame, so it waits longer than a short pause.
export const SETTLE_MS = 800

export interface PlayerSearch {
	streamURL?: string
}

interface Session {
	token: string | null
	expiresAt: number | null
	scopes: string[]
	userId: string | null
}

const emptySession = (): Session => ({ token: null, expiresAt: null, scopes: [], userId: null })

// jackbox.tv is another site, so the app cannot see into it. It does take focus when it is tapped or clicked.
// The mark goes on the frame itself, so a reloaded game starts unmarked.
function noteGameTouch() {
	const active = document.activeElement
	if (active instanceof HTMLIFrameElement && active.id === 'gameFrame') active.dataset.touched = 'true'
}

// Ask before leaving only once the game has been used. The stream comes back from the address bar.
function confirmUnload(event: BeforeUnloadEvent) {
	noteGameTouch()
	if (!document.querySelector('#gameFrame[data-touched]')) return
	event.preventDefault()
	event.returnValue = ''
}

function isLocalHost(hostname: string): boolean {
	return hostname === 'localhost' || hostname === '127.0.0.1'
}

async function copyText(value: string): Promise<void> {
	if (navigator.clipboard) {
		try {
			await navigator.clipboard.writeText(value)
			return
		} catch {
			// The textarea path below covers browsers that block the async clipboard API.
		}
	}
	const el = document.createElement('textarea')
	el.value = value
	el.setAttribute('readonly', '')
	el.style.position = 'absolute'
	el.style.left = '-9999px'
	document.body.appendChild(el)
	el.select()
	document.execCommand('copy')
	document.body.removeChild(el)
}

export function usePlayer(search: PlayerSearch) {
	const navigate = useNavigate()
	const initialUrl = search.streamURL ?? ''
	const [view, setViewState] = useState<ViewId>('swap')
	const [streamInFront, setStreamInFront] = useState(true)
	const [draft, setDraft] = useState(initialUrl)
	const [activeUrl, setActiveUrl] = useState(initialUrl)
	const [howToOpen, setHowToOpen] = useState(false)
	const [settingsOpen, setSettingsOpen] = useState(false)
	const [layoutHighlighted, setLayoutHighlighted] = useState(false)
	const [viewerLimit, setViewerLimit] = useState<ViewerLimit>(8)
	const [includeNaughty, setIncludeNaughty] = useState(false)
	const [invertUi, setInvertUi] = useState(false)
	const [splitRatio, setSplitRatio] = useState(DEFAULT_SPLIT)
	const [uiOpen, setUiOpen] = useState(true)
	const [menuOpen, setMenuOpen] = useState(true)
	const [shareNotice, setShareNotice] = useState(false)
	const [followedOpen, setFollowedOpen] = useState(false)
	const [searching, setSearching] = useState(false)
	const [statusMessage, setStatusMessage] = useState<string | null>(null)
	const [gameNonce, setGameNonce] = useState(0)
	const [embedNonce, setEmbedNonce] = useState(0)
	const [reloadOpen, setReloadOpen] = useState(false)
	const [authed, setAuthed] = useState(false)
	const [followedStatus, setFollowedStatus] = useState<string | null>(null)
	const [followedStreams, setFollowedStreams] = useState<FollowedJackboxStream[]>([])
	const [followedNeedsAuth, setFollowedNeedsAuth] = useState(false)
	const [height, setHeight] = useState<number | null>(null)
	const [sideBySide, setSideBySide] = useState(false)
	const [fullscreenPrompt, setFullscreenPrompt] = useState(false)
	const [canFullscreen, setCanFullscreen] = useState(false)
	const [fullscreen, setFullscreen] = useState(false)
	// Which pane scroll and swipe views are showing.
	const [shownPane, setShownPane] = useState<PaneId>('stream')

	const sessionRef = useRef<Session>(emptySession())
	const activeUrlRef = useRef(initialUrl)
	const draftRef = useRef(initialUrl)
	const followedCountRef = useRef(0)
	const peekTimer = useRef<number | undefined>(undefined)
	const focusTimer = useRef<number | undefined>(undefined)
	const shareTimer = useRef<number | undefined>(undefined)
	const followedTimer = useRef<number | undefined>(undefined)
	const inputRef = useRef<HTMLInputElement>(null)
	const panesRef = useRef<HTMLDivElement>(null)
	const settleTimer = useRef<number | undefined>(undefined)

	function rememberSession(next: Session) {
		sessionRef.current = next
		const store = browserLocalStorage()
		if (store && next.token) writeToken(store, next.token, next.expiresAt)
		setAuthed(next.token !== null)
	}

	function forgetSession() {
		const store = browserLocalStorage()
		if (store) clearToken(store)
		sessionRef.current = emptySession()
		setAuthed(false)
	}

	async function refreshValidation(token: string) {
		const result = await validateToken(token)
		if (sessionRef.current.token !== token) return
		if (!result.ok) {
			if (result.status === 401) forgetSession()
			return
		}
		rememberSession({
			token,
			expiresAt: expiresAtFromSeconds(result.validation.expires_in),
			scopes: result.validation.scopes,
			userId: result.validation.user_id,
		})
	}

	function pushStream(url: string) {
		const searchUpdate: PlayerSearch = {}
		if (url.length > 8) searchUpdate.streamURL = url
		void navigate({ to: '/', search: searchUpdate })
	}

	function commitUrl(raw: string, reloadGame: boolean) {
		const normalized = normalizeStreamInput(raw)
		draftRef.current = normalized
		setDraft(normalized)
		const action = streamCommitAction(activeUrlRef.current, normalized)
		if (action === 'set') {
			activeUrlRef.current = normalized
			setActiveUrl(normalized)
			document.title = documentTitleForStream(normalized)
			if (reloadGame) setGameNonce((value) => value + 1)
			pushStream(normalized)
		} else if (action === 'clear') {
			const alreadyClear = activeUrlRef.current.length < 9
			activeUrlRef.current = ''
			setActiveUrl('')
			document.title = documentTitleForStream('')
			if (!alreadyClear) pushStream('')
		} else {
			setActiveUrl(normalized)
			activeUrlRef.current = normalized
		}
	}

	function stopPeek() {
		window.clearTimeout(peekTimer.current)
		peekTimer.current = undefined
	}

	function openUi() {
		setUiOpen(true)
		setMenuOpen(true)
	}

	function closeUi() {
		setUiOpen(false)
		setMenuOpen(false)
	}

	function closeMenu() {
		// Opening the menu focuses the URL field a moment later, which must not happen once it is closed.
		window.clearTimeout(focusTimer.current)
		closeUi()
		inputRef.current?.blur()
	}

	function peekUi() {
		openUi()
		stopPeek()
		peekTimer.current = window.setTimeout(() => closeUi(), PEEK_MS)
	}

	function startAuth(action: 'random' | 'stream', forceVerify = false) {
		const local = browserLocalStorage()
		const session = browserSessionStorage()
		if (!local || !session) return
		const state = createOauthState()
		session.setItem(SESSION_KEYS.oauthState, state)
		writeAfterAuthAction(local, action === 'random' ? 'random' : draftRef.current)
		window.removeEventListener('beforeunload', confirmUnload)
		window.location.assign(
			buildAuthorizeUrl({
				clientId: TWITCH_CLIENT_ID,
				redirectUri: redirectUriForLocation(window.location),
				state,
				forceVerify: forceVerify || readDisconnected(local),
			}),
		)
	}

	async function loadFollowed(token: string, userId: string | null, scopes: string[]) {
		if (!hasFollowScope(scopes)) {
			setFollowedNeedsAuth(true)
			setFollowedStreams([])
			setFollowedStatus(null)
			return
		}
		setFollowedNeedsAuth(false)
		setFollowedStatus(followedCountRef.current === 0 ? 'Generating list...' : 'Updating list...')
		const result = await listFollowedJackboxStreams({ token, userId, games: gamesFor(readIncludeNaughty(browserLocalStorage()!)) })
		setFollowedStatus(null)
		if (sessionRef.current.token !== token) return
		if (!result.ok) {
			if (result.reason === 'unauthorized') {
				const validation = await validateToken(token)
				if (!validation.ok) {
					forgetSession()
					setFollowedNeedsAuth(true)
					return
				}
				rememberSession({
					token,
					expiresAt: expiresAtFromSeconds(validation.validation.expires_in),
					scopes: validation.validation.scopes,
					userId: validation.validation.user_id,
				})
				setFollowedNeedsAuth(!hasFollowScope(validation.validation.scopes))
				return
			}
			setStatusMessage(result.message)
			return
		}
		followedCountRef.current = result.streams.length
		setFollowedStreams(result.streams)
	}

	async function findStream() {
		const token = sessionRef.current.token
		if (!token) {
			startAuth('random')
			return
		}
		setSearching(true)
		setDraft('Searching...')
		setStatusMessage(null)
		const result = await findJackboxStream({ token, viewerLimit: readViewerLimit(browserLocalStorage()!), games: gamesFor(readIncludeNaughty(browserLocalStorage()!)) })
		setSearching(false)
		if (!result.ok) {
			setDraft(activeUrlRef.current)
			draftRef.current = activeUrlRef.current
			if (result.reason === 'unauthorized') {
				forgetSession()
				startAuth('random')
				return
			}
			setStatusMessage(result.message)
			return
		}
		commitUrl(result.url, true)
	}

	useEffect(() => {
		const next = search.streamURL ?? ''
		if (next === activeUrlRef.current) return
		activeUrlRef.current = next
		draftRef.current = next
		setActiveUrl(next)
		setDraft(next)
		document.title = documentTitleForStream(next.length > 8 ? next : '')
	}, [search.streamURL])

	useEffect(() => {
		const local = browserLocalStorage()
		const sessionStore = browserSessionStorage()
		if (!local || !sessionStore) return

		setViewerLimit(readViewerLimit(local))
		setIncludeNaughty(readIncludeNaughty(local))
		setInvertUi(readInvertUi(local))
		setSplitRatio(readSplitRatio(local))

		// Offered on phones and tablets. An iPhone cannot do it, and a computer has its own key.
		const offerFullscreen = Boolean(document.fullscreenEnabled) && window.matchMedia('(pointer: coarse)').matches
		setCanFullscreen(offerFullscreen)
		// Browsers only go full screen from a tap, so ask. Once a visit, and not when opened from a home screen.
		const installed = offerFullscreen && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
		if (offerFullscreen && !installed && sessionStore.getItem(SESSION_KEYS.fullscreenAsked) === null) setFullscreenPrompt(true)
		const onFullscreenChange = () => setFullscreen(document.fullscreenElement !== null)
		document.addEventListener('fullscreenchange', onFullscreenChange)

		const storedToken = readToken(local)
		if (storedToken) {
			sessionRef.current = { ...emptySession(), token: storedToken, expiresAt: null }
			setAuthed(true)
		}

		const callbackRaw = sessionStore.getItem(SESSION_KEYS.oauthCallback)
		if (callbackRaw !== null) sessionStore.removeItem(SESSION_KEYS.oauthCallback)
		const callback = callbackRaw === null ? null : parseOauthCallback(callbackRaw)
		const expectedState = sessionStore.getItem(SESSION_KEYS.oauthState)
		if (callback) sessionStore.removeItem(SESSION_KEYS.oauthState)

		let tokenForValidation = storedToken
		if (callback?.type === 'token' && oauthStateMatches(expectedState, callback.grant.state)) {
			const expiresAt = callback.grant.expiresIn === null ? null : expiresAtFromSeconds(callback.grant.expiresIn)
			writeToken(local, callback.grant.accessToken, expiresAt)
			writeDisconnected(local, false)
			sessionRef.current = {
				token: callback.grant.accessToken,
				expiresAt,
				scopes: callback.grant.scope,
				userId: null,
			}
			tokenForValidation = callback.grant.accessToken
			setAuthed(true)
		} else if (callback?.type === 'error') {
			// A failed sign-in never starts another one, so a repeating Twitch error cannot loop.
			if (readAfterAuthAction(local) === 'random') clearAfterAuthAction(local)
			if (oauthStateMatches(expectedState, callback.error.state) && callback.error.error !== 'access_denied') {
				setStatusMessage('Twitch sign-in failed. Please try again.')
			}
		}

		const action = readAfterAuthAction(local)
		if (action !== null) {
			clearAfterAuthAction(local)
			if (action !== 'random') commitUrl(action, false)
			// Coming back without signing in must not send the browser to Twitch again.
			else if (sessionRef.current.token) void findStream()
		}

		if (tokenForValidation) void refreshValidation(tokenForValidation)

		const hasStream = (search.streamURL ?? '') !== '' || (action !== null && action !== '' && action !== 'random')
		if (hasStream) peekUi()
		else if (window.innerWidth < 768) {
			openUi()
			window.setTimeout(() => setMenuOpen(false), PEEK_MS)
		} else openUi()

		if (!isLocalHost(window.location.hostname)) window.addEventListener('beforeunload', confirmUnload)
		// Going into the stream or the game closes the menu and URL bar.
		let focused = document.activeElement
		const watchFocus = () => {
			noteGameTouch()
			const active = document.activeElement
			if (active === focused) return
			focused = active
			if (active instanceof HTMLIFrameElement && active.closest('#viewPanes')) closeMenu()
		}
		// Focus has just left this page, so whatever frame has it now is newly entered.
		const onBlur = () => {
			focused = null
			watchFocus()
		}
		window.addEventListener('blur', onBlur)
		// Moving from the stream frame to the game frame tells this page nothing, so look now and then too.
		const focusCheck = window.setInterval(watchFocus, 500)

		const touch = window.matchMedia('(pointer: coarse)')
		let width: number | null = null
		const onResize = () => {
			setHeight(window.innerHeight)
			// A soft keyboard takes height but no width, and must not change the layout under the typing.
			if (touch.matches && window.innerWidth === width) return
			width = window.innerWidth
			setSideBySide(window.matchMedia('(orientation: landscape)').matches)
			// A picked layout is saved and always wins. Until then the screen decides.
			setViewState(readView(local) ?? startingView(window.matchMedia(PHONE_QUERY).matches))
		}
		onResize()
		window.addEventListener('resize', onResize)

		let lastValidation = Date.now()
		const interval = window.setInterval(() => {
			const token = sessionRef.current.token
			if (!token) return
			lastValidation = Date.now()
			void refreshValidation(token)
		}, VALIDATION_INTERVAL_MS)
		const onVisible = () => {
			if (document.visibilityState !== 'visible') return
			if (Date.now() - lastValidation < VALIDATION_INTERVAL_MS) return
			const token = sessionRef.current.token
			if (!token) return
			lastValidation = Date.now()
			void refreshValidation(token)
		}
		document.addEventListener('visibilitychange', onVisible)

		return () => {
			window.removeEventListener('beforeunload', confirmUnload)
			window.removeEventListener('resize', onResize)
			window.removeEventListener('blur', onBlur)
			window.clearInterval(focusCheck)
			document.removeEventListener('fullscreenchange', onFullscreenChange)
			window.clearInterval(interval)
			document.removeEventListener('visibilitychange', onVisible)
			stopPeek()
		}
	}, [])

	const resolution: StreamResolution = resolveStreamInput(activeUrl)
	// Every control is labelled while the menu is open, unless something is in front of them.
	const hintsOpen = menuOpen && !settingsOpen && !howToOpen && !reloadOpen && !fullscreenPrompt

	function showPane(pane: PaneId) {
		const panes = panesRef.current
		const target = panes?.querySelector<HTMLElement>(pane === 'game' ? '#gamePane' : '#streamPane')
		if (panes && target) panes.scrollTo({ left: target.offsetLeft, top: target.offsetTop, behavior: 'smooth' })
	}

	// The pane on top in swap view, or scrolled to in scroll and swipe views.
	const frontPane: PaneId = view === 'swap' ? (streamInFront ? 'stream' : 'game') : shownPane

	// CSS scroll snapping does not run when a swipe starts inside the Twitch or Jackbox frame, so finish the move here.
	function settlePanes(panes: HTMLElement, vertical: boolean) {
		const size = vertical ? panes.clientHeight : panes.clientWidth
		const position = vertical ? panes.scrollTop : panes.scrollLeft
		const target = Math.round(position / size) * size
		if (size > 0 && Math.abs(position - target) > 1) panes.scrollTo({ [vertical ? 'top' : 'left']: target, behavior: 'smooth' })
	}

	function toggleFullscreen() {
		const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })
		// A browser may refuse, which leaves things as they were.
		change.catch(() => undefined)
	}

	function showView(next: ViewId) {
		window.clearTimeout(settleTimer.current)
		if (next !== view) {
			panesRef.current?.scrollTo(0, 0)
			setShownPane('stream')
		}
		setViewState(next)
	}

	return {
		view,
		streamInFront,
		draft,
		searching,
		uiOpen,
		menuOpen,
		hintsOpen,
		howToOpen,
		settingsOpen,
		layoutHighlighted,
		frontPane,
		viewerLimit,
		includeNaughty,
		invertUi,
		splitRatio,
		shownPane,
		panesRef,
		shareNotice,
		followedOpen,
		statusMessage,
		gameNonce,
		embedNonce,
		reloadOpen,
		authed,
		followedStatus,
		followedStreams,
		followedNeedsAuth,
		height,
		sideBySide,
		fullscreenPrompt,
		canFullscreen,
		fullscreen,
		resolution,
		inputRef,
		setReloadOpen,
		setHowToOpen,
		setSettingsOpen,
		stopPeek,
		onDraftChange(value: string) {
			commitUrl(value, true)
		},
		onDraftFocus() {
			stopPeek()
			setFollowedOpen(true)
			commitUrl(draftRef.current, true)
			const session = sessionRef.current
			if (!session.token) {
				setFollowedNeedsAuth(true)
				return
			}
			void loadFollowed(session.token, session.userId, session.scopes)
		},
		onDraftBlur() {
			commitUrl(draftRef.current, true)
			window.clearTimeout(followedTimer.current)
			followedTimer.current = window.setTimeout(() => setFollowedOpen(false), 3000)
		},
		onSubmit(event: { preventDefault(): void }) {
			event.preventDefault()
			commitUrl(draftRef.current, true)
			window.clearTimeout(followedTimer.current)
			setFollowedOpen(false)
			closeUi()
		},
		onClear() {
			stopPeek()
			commitUrl('', true)
			inputRef.current?.focus()
		},
		async onShare() {
			stopPeek()
			const current = activeUrlRef.current.length > 8 ? activeUrlRef.current : draftRef.current
			await copyText(shareUrl(window.location.origin, window.location.pathname, current))
			setShareNotice(true)
			window.clearTimeout(shareTimer.current)
			shareTimer.current = window.setTimeout(() => {
				setShareNotice(false)
				closeUi()
			}, 3000)
		},
		onFullscreen() {
			closeMenu()
			toggleFullscreen()
		},
		onAcceptFullscreen() {
			toggleFullscreen()
		},
		onFullscreenPrompt(open: boolean) {
			setFullscreenPrompt(open)
			if (!open) browserSessionStorage()?.setItem(SESSION_KEYS.fullscreenAsked, 'true')
		},
		onFind() {
			void findStream()
		},
		onHowTo() {
			setHowToOpen(true)
		},
		onSettings() {
			setLayoutHighlighted(false)
			setSettingsOpen(true)
		},
		onChangeLayout() {
			setLayoutHighlighted(true)
			setSettingsOpen(true)
		},
		onResetSettings() {
			const store = browserLocalStorage()
			if (!store) return
			clearSettings(store)
			setViewerLimit(readViewerLimit(store))
			setIncludeNaughty(readIncludeNaughty(store))
			setInvertUi(readInvertUi(store))
			setSplitRatio(readSplitRatio(store))
			showView(startingView(window.matchMedia(PHONE_QUERY).matches))
		},
		onViewerLimit(value: ViewerLimit) {
			setViewerLimit(value)
			const store = browserLocalStorage()
			if (store) writeViewerLimit(store, value)
		},
		onIncludeNaughty(value: boolean) {
			setIncludeNaughty(value)
			const store = browserLocalStorage()
			if (store) writeIncludeNaughty(store, value)
		},
		onInvertUi(value: boolean) {
			setInvertUi(value)
			const store = browserLocalStorage()
			if (store) writeInvertUi(store, value)
		},
		onMenu() {
			if (!menuOpen) {
				openUi()
				// Take focus back from a frame, so that going into it again is noticed.
				if (document.activeElement instanceof HTMLIFrameElement) {
					document.activeElement.blur()
					window.focus()
				}
				if (!/Android|iPhone/i.test(navigator.userAgent)) {
					focusTimer.current = window.setTimeout(() => inputRef.current?.focus(), 1000)
				}
				return
			}
			closeMenu()
		},
		onSelectView(next: ViewId) {
			showView(next)
			const store = browserLocalStorage()
			if (store) writeView(store, next)
		},
		onPanesScroll(panes: HTMLElement) {
			if (view !== 'scroll' && view !== 'swipe') return
			const past = view === 'scroll' ? panes.scrollTop > panes.clientHeight / 2 : panes.scrollLeft > panes.clientWidth / 2
			setShownPane(past ? 'game' : 'stream')
			window.clearTimeout(settleTimer.current)
			settleTimer.current = window.setTimeout(() => settlePanes(panes, view === 'scroll'), SETTLE_MS)
		},
		// Fires once the finger has lifted and momentum has stopped, but not after every swipe that starts in a frame.
		onPanesScrollEnd(panes: HTMLElement) {
			if (view !== 'scroll' && view !== 'swipe') return
			window.clearTimeout(settleTimer.current)
			settlePanes(panes, view === 'scroll')
		},
		onSwapPanes() {
			if (view === 'scroll' || view === 'swipe') {
				showPane(shownPane === 'stream' ? 'game' : 'stream')
				return
			}
			setStreamInFront((value) => !value)
		},
		/** Saved once the divider is let go. */
		onSplit(ratio: number, done: boolean) {
			setSplitRatio(ratio)
			const store = browserLocalStorage()
			if (done && store) writeSplitRatio(store, ratio)
		},
		onShowGame() {
			setHowToOpen(false)
			if (view === 'scroll' || view === 'swipe') showPane('game')
			else if (view === 'swap') setStreamInFront(false)
		},
		onReload() {
			closeMenu()
			if (view !== 'split' && frontPane === 'stream') setEmbedNonce((value) => value + 1)
			// Reloading the game is confirmed first, and split view asks which pane.
			else setReloadOpen(true)
		},
		onReloadStream() {
			setEmbedNonce((value) => value + 1)
			setReloadOpen(false)
		},
		onConfirmReloadGame() {
			setGameNonce((value) => value + 1)
			setReloadOpen(false)
		},
		onPickStream(login: string) {
			commitUrl(`https://twitch.tv/${login}`, true)
			setFollowedOpen(false)
		},
		onConnect() {
			startAuth('stream')
		},
		onAuthorize() {
			startAuth('stream', authed && !hasFollowScope(sessionRef.current.scopes))
		},
		async onRevoke() {
			const token = sessionRef.current.token
			const store = browserLocalStorage()
			if (store) writeDisconnected(store, true)
			forgetSession()
			setFollowedNeedsAuth(true)
			setFollowedStreams([])
			followedCountRef.current = 0
			if (token) await revokeToken(TWITCH_CLIENT_ID, token)
		},
	}
}

export type PlayerController = ReturnType<typeof usePlayer>
