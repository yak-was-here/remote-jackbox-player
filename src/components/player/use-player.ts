import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

import type { MessageKey } from '@/i18n/messages'
import type { Locale } from '@/i18n/locales'
import { useI18n } from '@/i18n/provider'
import {
	browserLocalStorage,
	browserSessionStorage,
	clearAfterAuthAction,
	clearFindFilters,
	clearSettings,
	clearToken,
	readAfterAuthAction,
	readAskFullscreen,
	readBraveNotice,
	readChatShare,
	readFindGrouping,
	readFindLanguages,
	readFindSort,
	readViewerFilter,
	readLowQualityFilter,
	readDisconnected,
	readToken,
	readInvertUi,
	readIncludeNaughty,
	readSplitRatio,
	readGameSite,
	readView,
	SESSION_KEYS,
	writeAfterAuthAction,
	writeAskFullscreen,
	writeDisconnected,
	writeInvertUi,
	writeIncludeNaughty,
	writeSplitRatio,
	writeGameSite,
	writeFindGrouping,
	writeFindLanguages,
	writeFindSort,
	writeViewerFilter,
	writeLowQualityFilter,
	writeBraveNotice,
	writeChatShare,
	type FindLanguages,
	type KeyValueStore,
	type StreamGrouping,
	type StreamSort,
	writeToken,
	writeView,
	type ViewId,
} from '@/lib/storage'
import { isLowQuality } from '@/lib/low-quality'
import { DEFAULT_SPLIT } from '@/lib/split'
import { effectiveLanguages, filterByLanguage, toggleLanguage } from '@/lib/stream-languages'
import { DEFAULT_GAME_URL, documentTitleForStream, isCompleteAddress, normalizeStreamInput, resolveStreamInput, shareUrl, streamCommitAction, GAME_URLS, type GameSite, type StreamResolution } from '@/lib/stream-url'
import {
	buildAuthorizeUrl,
	createOauthState,
	expiresAtFromSeconds,
	gamesFor,
	hasFollowScope,
	listFollowedJackboxStreams,
	listJackboxStreams,
	mergeStreams,
	oauthStateMatches,
	parseOauthCallback,
	pickRandomItem,
	underViewers,
	type ViewerFilter,
	redirectUriForLocation,
	revokeToken,
	TWITCH_CLIENT_ID,
	validateToken,
	VALIDATION_INTERVAL_MS,
	type ApiFailure,
	type TwitchStream,
} from '@/lib/twitch'
import { PHONE_QUERY, startingView } from '@/lib/views'

export const PEEK_MS = 3000

// Narrower than this, the control labels reach across the instructions.
export const NARROW_QUERY = '(max-width: 767px)'

// The least time from one Refresh to the next, so Twitch is not asked over and over.
export const REFRESH_COOLDOWN_MS = 5000

/** How long typing has to stop before the address is loaded. */
export const TYPING_PAUSE_MS = 1000

export type PaneId = 'stream' | 'game'

// Backup for scrollend. A timer cannot see a finger held still in a frame, so it waits longer than a short pause.
export const SETTLE_MS = 800

export interface PlayerSearch {
	/** The app's language, named for the card a copied link makes. Only the head reads it, never the app. */
	lang?: Locale
	streamURL?: string
}

interface Session {
	token: string | null
	expiresAt: number | null
	scopes: string[]
	userId: string | null
}

/** What the find dialog has to list. */
export type Browse =
	| { status: 'loading' }
	| { status: 'error'; failure: ApiFailure }
	/** `streams` is every channel found, once each. The lists and Pick one for me all read from it. */
	| { status: 'ready'; streams: TwitchStream[]; followedIds: string[]; followedProblem: 'access' | 'error' | null }

// What to do once Twitch sends the person back: open the find dialog, keeping the stream that was up.
const FIND_ACTION = 'find'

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
	const { locale, setPreference } = useI18n()
	const initialUrl = search.streamURL ?? ''
	const [view, setViewState] = useState<ViewId>('swap')
	const [streamInFront, setStreamInFront] = useState(true)
	const [draft, setDraft] = useState(initialUrl)
	const [activeUrl, setActiveUrl] = useState(initialUrl)
	const [howToOpen, setHowToOpen] = useState(false)
	// Set when the How-to was opened to show the part about chat and follow.
	const [chatHelpWanted, setChatHelpWanted] = useState(false)
	const [settingsOpen, setSettingsOpen] = useState(false)
	// The setting to point out when Settings was opened to change it.
	const [highlighted, setHighlighted] = useState<'layout' | null>(null)
	const [viewerFilter, setViewerFilter] = useState<ViewerFilter>(8)
	const [includeNaughty, setIncludeNaughty] = useState(false)
	const [lowQualityFilter, setLowQualityFilter] = useState(true)
	// Null until the person is asked, and undefined until this browser's answer has been read.
	const [gameSite, setGameSite] = useState<GameSite | null | undefined>(undefined)
	const [invertUi, setInvertUi] = useState(false)
	const [splitRatio, setSplitRatio] = useState(DEFAULT_SPLIT)
	// The chat's share beside the video and below it.
	const [chatShare, setChatShare] = useState<{ wide: number | null; tall: number | null }>({ wide: null, tall: null })
	const [uiOpen, setUiOpen] = useState(true)
	// The menu and its labels are showing themselves off, and will close again.
	const [peeking, setPeeking] = useState(false)
	// A visit without a stream starts with the menu closed, and Find in front.
	const [narrow, setNarrow] = useState(false)
	const [menuOpen, setMenuOpen] = useState(initialUrl !== '')
	const [shareNotice, setShareNotice] = useState(false)
	const [findOpen, setFindOpen] = useState(false)
	// The on-screen keyboard leaves no room for the control labels.
	const [typingOnTouch, setTypingOnTouch] = useState(false)
	const [isBrave, setIsBrave] = useState(false)
	const [refreshing, setRefreshing] = useState(false)
	const [refreshHeld, setRefreshHeld] = useState(false)
	const [browse, setBrowse] = useState<Browse>({ status: 'loading' })
	const [findGrouping, setFindGrouping] = useState<StreamGrouping>('game')
	const [findSort, setFindSort] = useState<StreamSort>('viewers')
	const [findLanguages, setFindLanguages] = useState<FindLanguages>(null)
	const [statusMessage, setStatusMessage] = useState<MessageKey | null>(null)
	const [gameNonce, setGameNonce] = useState(0)
	const [embedNonce, setEmbedNonce] = useState(0)
	const [reloadOpen, setReloadOpen] = useState(false)
	const [authed, setAuthed] = useState(false)
	const [height, setHeight] = useState<number | null>(null)
	const [fullscreenPrompt, setFullscreenPrompt] = useState(false)
	const [askFullscreen, setAskFullscreen] = useState(true)
	const [onBrave, setOnBrave] = useState(false)
	const [canFullscreen, setCanFullscreen] = useState(false)
	const [fullscreen, setFullscreen] = useState(false)
	// Which pane scroll and swipe views are showing.
	const [shownPane, setShownPane] = useState<PaneId>('stream')

	const sessionRef = useRef<Session>(emptySession())
	const activeUrlRef = useRef(initialUrl)
	const draftRef = useRef(initialUrl)
	const typingTimer = useRef<number | undefined>(undefined)
	// Count up to drop the answer to a request that no longer matters.
	const browseRequest = useRef(0)
	// Read at once, where the state would lag behind a second tap.
	const refreshHeldRef = useRef(false)
	const focusTimer = useRef<number | undefined>(undefined)
	const shareTimer = useRef<number | undefined>(undefined)
	const inputRef = useRef<HTMLInputElement>(null)
	const panesRef = useRef<HTMLDivElement>(null)
	const settleTimer = useRef<number | undefined>(undefined)
	const loadedGameUrlRef = useRef<string | null>(null)
	// Find greets a visit once, though development runs the effect below twice.
	const greetedRef = useRef(false)
	// Set while Find waits for the help to be read.
	const findAfterHowToRef = useRef(false)

	function rememberSession(next: Session) {
		sessionRef.current = next
		const store = browserLocalStorage()
		if (store && next.token) writeToken(store, next.token, next.expiresAt)
		setAuthed(next.token !== null)
	}

	function showSavedFindFilters(store: KeyValueStore) {
		setViewerFilter(readViewerFilter(store))
		setFindGrouping(readFindGrouping(store))
		setFindSort(readFindSort(store))
		setFindLanguages(readFindLanguages(store))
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
		// The address always names the app's language, for the card a copied link makes.
		const searchUpdate: PlayerSearch = { lang: locale }
		if (url.length > 8) searchUpdate.streamURL = url
		void navigate({ to: '/', search: searchUpdate })
	}

	function commitUrl(raw: string, reloadGame: boolean) {
		window.clearTimeout(typingTimer.current)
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
		setPeeking(false)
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
		setPeeking(true)
	}

	function startAuth(action: typeof FIND_ACTION | 'stream', forceVerify = false) {
		const local = browserLocalStorage()
		const session = browserSessionStorage()
		if (!local || !session) return
		const state = createOauthState()
		session.setItem(SESSION_KEYS.oauthState, state)
		writeAfterAuthAction(local, action === FIND_ACTION ? `${FIND_ACTION} ${draftRef.current}` : draftRef.current)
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

	/** `keepList` leaves what is showing in place, with Refresh turning, until the new answer arrives. */
	async function loadStreams(keepList = false) {
		const request = ++browseRequest.current
		const token = sessionRef.current.token
		if (!token) return
		setRefreshing(keepList)
		if (!keepList) setBrowse({ status: 'loading' })
		// The user id and permissions come from validation, which may not have answered yet.
		if (sessionRef.current.userId === null) await refreshValidation(token)
		const { userId, scopes } = sessionRef.current
		const games = gamesFor(readIncludeNaughty(browserLocalStorage()!))
		const [all, followed] = await Promise.all([
			listJackboxStreams({ token, games }),
			hasFollowScope(scopes) ? listFollowedJackboxStreams({ token, userId, games }) : null,
		])
		// A newer request answers for itself.
		if (request !== browseRequest.current) return
		setRefreshing(false)
		if (sessionRef.current.token !== token) return
		if (!all.ok) {
			// Forgets the token if Twitch no longer accepts it, which brings up the connect button.
			if (all.reason === 'unauthorized') await refreshValidation(token)
			setBrowse({ status: 'error', failure: all })
			return
		}
		// Twitch keeps a channel's picture at one address, so the browser would go on showing the one it has.
		const loadedAt = Date.now()
		setBrowse({
			status: 'ready',
			streams: mergeStreams(all.streams, followed?.ok ? followed.streams : []).map((stream) => ({ ...stream, thumbnail_url: `${stream.thumbnail_url}?t=${loadedAt}` })),
			followedIds: followed?.ok ? followed.streams.map((stream) => stream.user_id) : [],
			// Twitch also answers "unauthorized" when the follows permission was never given.
			followedProblem: followed === null || (!followed.ok && followed.reason === 'unauthorized') ? 'access' : followed.ok ? null : 'error',
		})
	}

	/** For when the games asked for change: the list held is not the one wanted. */
	function dropStreams() {
		browseRequest.current += 1
		setRefreshing(false)
		setBrowse({ status: 'loading' })
	}

	/** Held until the answer is in and the cooldown is over, whichever is later. */
	async function refreshStreams() {
		if (refreshHeldRef.current) return
		refreshHeldRef.current = true
		setRefreshHeld(true)
		const cooled = new Promise((resolve) => window.setTimeout(resolve, REFRESH_COOLDOWN_MS))
		await loadStreams(true)
		await cooled
		refreshHeldRef.current = false
		setRefreshHeld(false)
	}

	function showStreamPane() {
		if (view === 'scroll' || view === 'swipe') showPane('stream')
		else setStreamInFront(true)
	}

	function openStream(url: string) {
		setFindOpen(false)
		commitUrl(url, true)
		closeMenu()
		showStreamPane()
	}

	useEffect(() => {
		const next = search.streamURL ?? ''
		if (next === activeUrlRef.current) return
		window.clearTimeout(typingTimer.current)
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

		// A picked view is saved and always wins. Until then the screen decides.
		const phone = window.matchMedia(PHONE_QUERY)
		const applyView = () => setViewState(readView(local) ?? startingView(phone.matches))
		applyView()
		setIncludeNaughty(readIncludeNaughty(local))
		setLowQualityFilter(readLowQualityFilter(local))
		setGameSite(readGameSite(local))
		setInvertUi(readInvertUi(local))
		setSplitRatio(readSplitRatio(local))
		setChatShare({ wide: readChatShare(local, true), tall: readChatShare(local, false) })
		showSavedFindFilters(local)
		setAskFullscreen(readAskFullscreen(local))
		phone.addEventListener('change', applyView)
		const narrowScreen = window.matchMedia(NARROW_QUERY)
		const applyNarrow = () => setNarrow(narrowScreen.matches)
		applyNarrow()
		narrowScreen.addEventListener('change', applyNarrow)

		// Offered on phones and tablets. An iPhone cannot do it, and a computer has its own key.
		const offerFullscreen = Boolean(document.fullscreenEnabled) && window.matchMedia('(pointer: coarse)').matches
		setCanFullscreen(offerFullscreen)
		// Browsers only go full screen from a tap, so ask on every load, unless told not to or opened from a home screen.
		const installed = offerFullscreen && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
		if (offerFullscreen && !installed && readAskFullscreen(local)) setFullscreenPrompt(true)
		setIsBrave('brave' in navigator)
		if (readBraveNotice(local) && 'brave' in navigator) setOnBrave(true)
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
		let signInFailed = false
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
			if (oauthStateMatches(expectedState, callback.error.state) && callback.error.error !== 'access_denied') {
				signInFailed = true
				setStatusMessage('status.signInFailed')
			}
		}

		// Nothing here starts another sign-in, so a repeating Twitch error cannot loop.
		const action = readAfterAuthAction(local)
		let restored = ''
		if (action !== null) {
			clearAfterAuthAction(local)
			const toFind = action === FIND_ACTION || action.startsWith(`${FIND_ACTION} `)
			restored = toFind ? action.slice(FIND_ACTION.length + 1) : action
			if (!toFind || restored !== '') commitUrl(restored, false)
			if (toFind && sessionRef.current.token) setFindOpen(true)
		}

		if (tokenForValidation) void refreshValidation(tokenForValidation)

		const hasStream = (search.streamURL ?? '') !== '' || restored !== ''
		// With nothing to watch yet, finding something is next. A failed sign-in has to be read first.
		if (hasStream) peekUi()
		else if (!greetedRef.current && !signInFailed) setFindOpen(true)
		greetedRef.current = true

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

		const onResize = () => {
			setHeight(window.innerHeight)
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
			phone.removeEventListener('change', applyView)
			narrowScreen.removeEventListener('change', applyNarrow)
			document.removeEventListener('fullscreenchange', onFullscreenChange)
			window.clearInterval(interval)
			document.removeEventListener('visibilitychange', onVisible)
			stopPeek()
		}
	}, [])

	useEffect(() => {
		if (!findOpen || !authed) return
		// A list that has been seen stays up while it is brought up to date, with Refresh turning.
		void loadStreams(browse.status === 'ready')
	}, [findOpen, authed, includeNaughty])

	// A timer left running would act on a player that is gone.
	useEffect(() => () => window.clearTimeout(typingTimer.current), [])

	const resolution: StreamResolution = resolveStreamInput(activeUrl)
	const languageFilter = effectiveLanguages(findLanguages, locale)
	// What Find offers. The answers from Twitch are kept whole, so turning the filter off needs no new request.
	const found = browse.status === 'ready' ? browse.streams : []
	const listed = lowQualityFilter ? found.filter((stream) => !isLowQuality(stream)) : found
	// The unofficial sites are only for Russian, so any other language plays on the official one whatever was picked.
	const offersGameSites = locale === 'ru'
	const gameSiteUnanswered = offersGameSites && gameSite === null
	const chosenGameUrl = !offersGameSites ? DEFAULT_GAME_URL : gameSite ? GAME_URLS[gameSite] : null
	if (chosenGameUrl) loadedGameUrlRef.current = chosenGameUrl
	// Nothing loads before a site is chosen, and a game already loaded stays while the question is open.
	const gameUrl = chosenGameUrl ?? loadedGameUrlRef.current
	// Waits its turn after the full screen question. Other dialogs wait for it, as two arriving together hide each other from screen readers.
	const gameSiteQuestion = gameSiteUnanswered && !fullscreenPrompt
	const braveNotice = onBrave && !fullscreenPrompt && !gameSiteUnanswered
	// Every control is labelled while the menu is open, unless something is in front of them.
	const hintsOpen = menuOpen && !settingsOpen && !howToOpen && !findOpen && !reloadOpen && !fullscreenPrompt && !gameSiteUnanswered && !braveNotice && !typingOnTouch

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

	const labelsCovered = fullscreenPrompt || braveNotice || gameSiteUnanswered
	useEffect(() => {
		if (!peeking || labelsCovered) return
		const timer = window.setTimeout(() => {
			setPeeking(false)
			closeUi()
		}, PEEK_MS)
		return () => window.clearTimeout(timer)
	}, [peeking, labelsCovered])

	return {
		view,
		streamInFront,
		draft,
		findGrouping,
		findSort,
		languageFilter,
		// The URL bar stays while it is blank, so there is always somewhere to paste.
		barOpen: uiOpen || draft === '',
		menuOpen,
		hintsOpen,
		startBlurred: hintsOpen && narrow,
		howToOpen: howToOpen && !gameSiteUnanswered,
		chatHelpWanted,
		settingsOpen,
		highlighted,
		frontPane,
		viewerFilter,
		includeNaughty,
		lowQualityFilter,
		listed,
		invertUi,
		splitRatio,
		chatShare,
		shownPane,
		panesRef,
		shareNotice,
		findOpen: findOpen && !gameSiteUnanswered,
		refreshing,
		refreshHeld,
		browse,
		statusMessage,
		gameNonce,
		embedNonce,
		reloadOpen,
		authed,
		height,
		fullscreenPrompt,
		braveNotice,
		isBrave,
		askFullscreen,
		canFullscreen,
		fullscreen,
		resolution,
		// Until the saved choices are read, it is not known whether a question is coming.
		arrived: gameSite !== undefined,
		gameUrl,
		gameSiteQuestion,
		offersGameSites,
		gameSite: gameSite ?? 'tv',
		inputRef,
		setReloadOpen,
		/** Also brings back a Find that was waiting behind the help. */
		setHowToOpen(open: boolean) {
			setHowToOpen(open)
			if (open || !findAfterHowToRef.current) return
			findAfterHowToRef.current = false
			setFindOpen(true)
		},
		setSettingsOpen,
		stopPeek,
		/** Pasting loads at once. Typing loads once it pauses on something that looks whole. */
		onDraftChange(value: string, pasted = false) {
			if (pasted) return commitUrl(value, true)
			const next = normalizeStreamInput(value)
			draftRef.current = next
			setDraft(next)
			window.clearTimeout(typingTimer.current)
			typingTimer.current = window.setTimeout(() => {
				if (next === '' || isCompleteAddress(next)) commitUrl(next, true)
			}, TYPING_PAUSE_MS)
		},
		onDraftFocus() {
			setTypingOnTouch(window.matchMedia('(pointer: coarse)').matches)
			stopPeek()
			commitUrl(draftRef.current, true)
		},
		onDraftBlur() {
			setTypingOnTouch(false)
			commitUrl(draftRef.current, true)
		},
		onSubmit(event: { preventDefault(): void }) {
			event.preventDefault()
			commitUrl(draftRef.current, true)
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
			await copyText(shareUrl(window.location.origin, window.location.pathname, current, locale))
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
		/** Closed any way at all, it does not come back. */
		onCloseBraveNotice(showHelp: boolean) {
			setOnBrave(false)
			const store = browserLocalStorage()
			if (store) writeBraveNotice(store, false)
			if (!showHelp) return
			setChatHelpWanted(true)
			// Two dialogs arriving together hide each other from screen readers, so Find waits its turn.
			findAfterHowToRef.current = findOpen
			setFindOpen(false)
			setHowToOpen(true)
		},
		/** Forgets that the notice was closed, and puts it back up. */
		onShowBraveNotice() {
			const store = browserLocalStorage()
			if (store) writeBraveNotice(store, true)
			setSettingsOpen(false)
			setOnBrave(true)
		},
		onFullscreenPrompt(open: boolean) {
			setFullscreenPrompt(open)
		},
		onFind() {
			setFindOpen(true)
		},
		onHowToFind() {
			setSettingsOpen(false)
			findAfterHowToRef.current = false
			setHowToOpen(false)
			setFindOpen(true)
		},
		onFindOpenChange(open: boolean) {
			setFindOpen(open)
		},
		onRefreshStreams() {
			void refreshStreams()
		},
		// Picks from the same streams the dialog is listing, so never one that is not there to be seen.
		onPickForMe() {
			if (browse.status !== 'ready') return
			const picked = pickRandomItem(underViewers(filterByLanguage(listed, languageFilter), viewerFilter), Math.random)
			if (picked) openStream(`https://twitch.tv/${picked.user_login || picked.user_name}`)
		},
		onChatShare(sideBySide: boolean, share: number | null, save: boolean) {
			setChatShare((current) => ({ ...current, [sideBySide ? 'wide' : 'tall']: share }))
			const store = browserLocalStorage()
			if (save && store) writeChatShare(store, sideBySide, share)
		},
		onFindGrouping(value: StreamGrouping) {
			setFindGrouping(value)
			const store = browserLocalStorage()
			if (store) writeFindGrouping(store, value)
		},
		onFindSort(value: StreamSort) {
			setFindSort(value)
			const store = browserLocalStorage()
			if (store) writeFindSort(store, value)
		},
		/** Once one is picked the choice is kept, and the filter stops following the app's language. */
		onFindLanguage(picked: string) {
			const next = toggleLanguage(languageFilter, picked)
			setFindLanguages(next)
			const store = browserLocalStorage()
			if (store) writeFindLanguages(store, next)
		},
		onConnectToFind() {
			startAuth(FIND_ACTION)
		},
		onHowTo() {
			setChatHelpWanted(false)
			setHowToOpen(true)
		},
		onSettings() {
			setHighlighted(null)
			setSettingsOpen(true)
		},
		onChangeLayout() {
			setHighlighted('layout')
			setSettingsOpen(true)
		},
		onResetSettings() {
			const store = browserLocalStorage()
			if (!store) return
			clearSettings(store)
			setIncludeNaughty(readIncludeNaughty(store))
			dropStreams()
			setLowQualityFilter(readLowQualityFilter(store))
			setGameSite(readGameSite(store))
			setInvertUi(readInvertUi(store))
			setSplitRatio(readSplitRatio(store))
			setChatShare({ wide: null, tall: null })
			showSavedFindFilters(store)
			setPreference('device')
			setAskFullscreen(readAskFullscreen(store))
			showView(startingView(window.matchMedia(PHONE_QUERY).matches))
		},
		onAskFullscreen(value: boolean) {
			setAskFullscreen(value)
			const store = browserLocalStorage()
			if (store) writeAskFullscreen(store, value)
		},
		onViewerFilter(value: ViewerFilter) {
			setViewerFilter(value)
			const store = browserLocalStorage()
			if (store) writeViewerFilter(store, value)
		},
		onResetFindFilters() {
			const store = browserLocalStorage()
			if (!store) return
			clearFindFilters(store)
			showSavedFindFilters(store)
		},
		onLowQualityFilter(value: boolean) {
			setLowQualityFilter(value)
			const store = browserLocalStorage()
			if (store) writeLowQualityFilter(store, value)
		},
		onIncludeNaughty(value: boolean) {
			setIncludeNaughty(value)
			dropStreams()
			const store = browserLocalStorage()
			if (store) writeIncludeNaughty(store, value)
		},
		onGameSite(site: GameSite) {
			setGameSite(site)
			const store = browserLocalStorage()
			if (store) writeGameSite(store, site)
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
		onDismissMenu: closeMenu,
		/** Leaves whatever is open for the URL field. */
		onEnterUrl() {
			findAfterHowToRef.current = false
			setHowToOpen(false)
			setFindOpen(false)
			setSettingsOpen(false)
			window.clearTimeout(focusTimer.current)
			stopPeek()
			setMenuOpen(false)
			setUiOpen(true)
		},
		onShowGame() {
			setSettingsOpen(false)
			findAfterHowToRef.current = false
			setHowToOpen(false)
			setFindOpen(false)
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
			openStream(`https://twitch.tv/${login}`)
		},
		onConnect() {
			startAuth('stream')
		},
		onAuthorize() {
			startAuth(FIND_ACTION, authed && !hasFollowScope(sessionRef.current.scopes))
		},
		async onRevoke() {
			const token = sessionRef.current.token
			const store = browserLocalStorage()
			if (store) writeDisconnected(store, true)
			forgetSession()
			dropStreams()
			if (token) await revokeToken(TWITCH_CLIENT_ID, token)
		},
	}
}

export type PlayerController = ReturnType<typeof usePlayer>
