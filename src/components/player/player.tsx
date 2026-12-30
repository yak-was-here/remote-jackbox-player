import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useI18n } from '@/i18n/provider'
import { DEFAULT_GAME_URL } from '@/lib/stream-url'
import { loadTwitchEmbed, twitchFrames, type TwitchEmbedPlayer } from '@/lib/twitch-embed'
import { cn } from '@/lib/utils'
import { layoutForView } from '@/lib/views'

import { BraveNotice } from './brave-notice'
import { ChatDivider } from './chat-divider'
import { FindDialog } from './find-dialog'
import { GameSiteDialog } from './game-site-dialog'
import { HowToDialog } from './how-to'
import { Loading } from './loading'
import { PaneControls } from './pane-controls'
import { SettingsDialog } from './settings-dialog'
import { SplitDivider } from './split-divider'
import { StartPane } from './start-pane'
import { StreamBar } from './stream-bar'
import type { PlayerController } from './use-player'
import { ViewMenu } from './view-menu'

// A shared link can name any site. It may run and play, but not take the tab somewhere else.
const STREAM_SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups allow-presentation allow-storage-access-by-user-activation'

export function Player({ player }: { player: PlayerController }) {
	const layout = layoutForView(player.view, player.streamInFront)
	const channel = player.resolution.kind === 'twitch' ? player.resolution.channel : ''
	const videoRef = useRef<TwitchEmbedPlayer | null>(null)
	const resumeRef = useRef(false)
	const { t } = useI18n()
	// Read when the chat frame is made, which is later than the effect that asks for it.
	const chatTitle = t('pane.chatFrame')
	const chatTitleRef = useRef(chatTitle)
	chatTitleRef.current = chatTitle
	// Where the chat's divider goes, among frames that are made outside React.
	const [dividerSlot, setDividerSlot] = useState<Element | null>(null)
	// Twitch pauses a video that something covers, and leaves it paused. A dialog or the other pane
	// covers it for sure; the menu does only on a small screen.
	const paged = player.view === 'scroll' || player.view === 'swipe'
	const hidden =
		player.braveNotice ||
		player.gameSiteQuestion ||
		player.settingsOpen ||
		player.howToOpen ||
		player.findOpen ||
		player.reloadOpen ||
		(player.view === 'swap' && !player.streamInFront) ||
		(paged && player.shownPane !== 'stream')
	const overRef = useRef({ hidden: false, menu: false })
	// Twitch only starts a player that nothing covers, so it is made once the questions on arrival are answered.
	// One that is already up when a change in Settings brings the game site question is left alone.
	const questionFirst = !player.arrived || player.fullscreenPrompt || (player.gameSiteQuestion && !player.settingsOpen)

	useEffect(() => {
		if (channel === '' || questionFirst) return
		let cancelled = false
		void loadTwitchEmbed()
			.then(() => {
				if (cancelled || !window.Twitch) return
				const host = document.getElementById('twitchStream')
				if (!host) return
				const frames = twitchFrames(channel, window.location.hostname, chatTitleRef.current)
				host.replaceChildren(frames)
				setDividerSlot(frames.querySelector('.chat-divider-slot'))
				try {
					const embed = new window.Twitch.Embed('twitchVideo', {
						allowfullscreen: false,
						width: '100%',
						height: '100%',
						channel,
						theme: 'dark',
						layout: 'video',
						autoplay: true,
					})
					embed.addEventListener(window.Twitch.Embed.VIDEO_READY, () => {
						videoRef.current = embed.getPlayer()
						// If something is over it now, it starts once that goes.
						resumeRef.current = true
						videoRef.current.play()
					})
				} catch (error) {
					console.error('Twitch embed setup error', error)
				}
			})
			.catch((error: unknown) => {
				console.error('Twitch embed setup error', error)
			})
		return () => {
			cancelled = true
			videoRef.current = null
			resumeRef.current = false
			// React does not track the nodes Twitch adds, so remove them here.
			document.getElementById('twitchStream')?.replaceChildren()
		}
	}, [channel, player.embedNonce, questionFirst])

	// A change of language renames the chat frame where it is. Making it again would reload the stream.
	useEffect(() => {
		const chat = document.getElementById('twitchChat')
		if (chat) chat.title = chatTitle
	}, [chatTitle])

	// Starts it again once what covered it has gone, unless it was already stopped before that.
	useEffect(() => {
		const was = overRef.current
		overRef.current = { hidden, menu: player.menuOpen }
		const video = videoRef.current
		if (!video) return
		if (!was.hidden && !was.menu) resumeRef.current = !video.isPaused()
		const closed = (was.hidden && !hidden) || (was.menu && !player.menuOpen)
		if (!closed || hidden || !resumeRef.current) return
		// Once it has finished closing. The URL bar takes a second to slide away.
		const timer = window.setTimeout(() => video.play(), 1300)
		return () => window.clearTimeout(timer)
	}, [hidden, player.menuOpen])

	const showStart = player.resolution.kind === 'howto' || player.resolution.kind === 'empty' || player.resolution.kind === 'protocol'
	const showUnknown = player.resolution.kind === 'unknown'
	const showTwitch = player.resolution.kind === 'twitch'

	return (
		<TooltipProvider>
			<main
				id="player"
				data-view={player.view}
				className={cn('relative w-screen overflow-hidden', player.height === null && 'h-dvh')}
				style={
					{
						height: player.height ?? undefined,
						'--split': player.splitRatio,
					} as CSSProperties
				}
			>
				{/* The controls sit above both panes so no frame can cover them, and come first so Tab reaches the URL field first. */}
				<StreamBar player={player} />
				<ViewMenu player={player} />
				<PaneControls player={player} kind="stream" />
				<PaneControls player={player} kind="game" />
				{/* Starts below the URL bar while it is open, so the bar hides nothing in either pane. */}
				<div
					id="viewPanes"
					ref={player.panesRef}
					onScroll={(event) => player.onPanesScroll(event.currentTarget)}
					onScrollEnd={(event) => player.onPanesScrollEnd(event.currentTarget)}
					className={cn('absolute inset-x-0 bottom-0 transition-[top] duration-1000', player.barOpen ? 'top-10' : 'top-0', layout.playerClass)}
				>
					<section id="streamPane" className={cn('pane-background min-h-0', layout.streamClass)}>
						{showStart ? <StartPane player={player} /> : null}
						{showTwitch || showUnknown ? <Loading /> : null}
						{showUnknown && player.resolution.kind === 'unknown' ? (
							<iframe key={player.embedNonce} id="unknownStream" title={t('pane.streamFrame')} className="absolute inset-0 size-full" sandbox={STREAM_SANDBOX} src={player.resolution.value} />
						) : null}
						{showTwitch ? (
							// Where the pane buttons or the menu sit over the left edge, the video stays clear of them.
							<div
								id="twitchStream"
								className="absolute inset-0 size-full"
								data-clear-left={player.view !== 'split' || player.invertUi || undefined}
								data-chat-wide={player.chatShare.wide !== null || undefined}
								data-chat-tall={player.chatShare.tall !== null || undefined}
								style={
									{
										'--chat-wide': player.chatShare.wide === null ? undefined : `${player.chatShare.wide * 100}%`,
										'--chat-tall': player.chatShare.tall === null ? undefined : `${player.chatShare.tall * 100}%`,
									} as CSSProperties
								}
							/>
						) : (
							<div id="twitchStream" className="hidden" />
						)}
					</section>
					{player.view === 'split' ? <SplitDivider player={player} /> : null}
					<section id="gamePane" className={cn('pane-background min-h-0', layout.gameClass)}>
						<Loading />
						{/* Positioned, so it paints over the loading notice. */}
						{/* A new frame for another site, so switching adds nothing to the history. */}
						<iframe
							id="gameFrame"
							title="Jackbox"
							className="relative z-10 size-full"
							src={player.gameUrl ?? undefined}
							key={`${player.gameNonce} ${player.gameUrl}`}
							allow="autoplay; fullscreen; screen-wake-lock"
							// An unofficial site is kept from sending the whole app somewhere else.
							sandbox={player.gameUrl === DEFAULT_GAME_URL ? undefined : 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads'}
						/>
					</section>
				</div>
				{showTwitch && dividerSlot ? createPortal(<ChatDivider player={player} />, dividerSlot) : null}
				<BraveNotice player={player} />
				<FindDialog player={player} />
				<HowToDialog player={player} />
				<SettingsDialog player={player} />
				{/* After Settings, so it sits on top when picking Russian there brings it up. */}
				<GameSiteDialog player={player} />
				<AlertDialog open={player.reloadOpen} onOpenChange={player.setReloadOpen}>
					<AlertDialogContent id="reload">
						<AlertDialogHeader>
							<AlertDialogTitle>{t(player.view === 'split' ? 'reload.whichTitle' : 'reload.gameTitle')}</AlertDialogTitle>
							<AlertDialogDescription>{t(player.view === 'split' ? 'reload.whichBody' : 'reload.gameBody')}</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
							{player.view === 'split' ? (
								<>
									<AlertDialogAction onClick={player.onReloadStream}>{t('reload.stream')}</AlertDialogAction>
									<AlertDialogAction onClick={player.onConfirmReloadGame}>{t('reload.game')}</AlertDialogAction>
								</>
							) : (
								<AlertDialogAction onClick={player.onConfirmReloadGame}>{t('reload.confirm')}</AlertDialogAction>
							)}
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
				<AlertDialog open={player.fullscreenPrompt} onOpenChange={player.onFullscreenPrompt}>
					<AlertDialogContent id="fullscreenPrompt">
						<AlertDialogHeader>
							<AlertDialogTitle>{t('fullscreen.title')}</AlertDialogTitle>
							<AlertDialogDescription>{t('fullscreen.body')}</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel variant="ghost" onClick={() => player.onAskFullscreen(false)}>
								{t('fullscreen.never')}
							</AlertDialogCancel>
							<AlertDialogCancel>{t('fullscreen.notNow')}</AlertDialogCancel>
							<AlertDialogAction onClick={player.onAcceptFullscreen}>{t('fullscreen.accept')}</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</main>
		</TooltipProvider>
	)
}
