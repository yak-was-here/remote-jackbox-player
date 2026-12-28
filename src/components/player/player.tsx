import { useEffect, type CSSProperties } from 'react'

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
import { DEFAULT_GAME_URL } from '@/lib/stream-url'
import { loadTwitchEmbed } from '@/lib/twitch-embed'
import { cn } from '@/lib/utils'
import { layoutForView } from '@/lib/views'

import { FindDialog } from './find-dialog'
import { HowToDialog } from './how-to'
import { Loading } from './loading'
import { PaneControls } from './pane-controls'
import { SettingsDialog } from './settings-dialog'
import { SplitDivider } from './split-divider'
import { StartPane } from './start-pane'
import { StreamBar } from './stream-bar'
import type { PlayerController } from './use-player'
import { ViewMenu } from './view-menu'

export function Player({ player }: { player: PlayerController }) {
	const layout = layoutForView(player.view, player.streamInFront)
	const channel = player.resolution.kind === 'twitch' ? player.resolution.channel : ''

	useEffect(() => {
		if (channel === '') return
		let cancelled = false
		void loadTwitchEmbed()
			.then(() => {
				if (cancelled || !window.Twitch) return
				const host = document.getElementById('twitchStream')
				if (!host) return
				host.replaceChildren()
				try {
					const embed = new window.Twitch.Embed('twitchStream', {
						allowfullscreen: false,
						width: '100%',
						height: '100%',
						channel,
						theme: 'dark',
						layout: 'video-with-chat',
						autoplay: true,
					})
					embed.addEventListener(window.Twitch.Embed.VIDEO_READY, () => {
						embed.getPlayer().play()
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
			// React does not track the nodes Twitch adds, so remove them here.
			document.getElementById('twitchStream')?.replaceChildren()
		}
	}, [channel, player.embedNonce])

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
					className={cn('absolute inset-x-0 bottom-0 transition-[top] duration-1000', player.uiOpen ? 'top-10' : 'top-0', layout.playerClass)}
				>
					<section id="streamPane" className={cn('pane-background min-h-0', layout.streamClass)}>
						{showStart ? <StartPane player={player} /> : null}
						{showTwitch || showUnknown ? <Loading /> : null}
						{showUnknown && player.resolution.kind === 'unknown' ? (
							<iframe key={player.embedNonce} id="unknownStream" title="Stream" className="absolute inset-0 size-full" src={player.resolution.value} />
						) : null}
						{showTwitch ? <div id="twitchStream" className="absolute inset-0 size-full" /> : <div id="twitchStream" className="hidden" />}
					</section>
					{player.view === 'split' ? <SplitDivider player={player} /> : null}
					<section id="gamePane" className={cn('pane-background min-h-0', layout.gameClass)}>
						<Loading />
						{/* Positioned, so it paints over the loading notice. */}
						<iframe id="gameFrame" title="Jackbox" className="relative z-10 size-full" src={DEFAULT_GAME_URL} key={player.gameNonce} allow="autoplay; fullscreen; screen-wake-lock" />
					</section>
				</div>
				<HowToDialog player={player} />
				<FindDialog player={player} />
				<SettingsDialog player={player} />
				<AlertDialog open={player.reloadOpen} onOpenChange={player.setReloadOpen}>
					<AlertDialogContent id="reload">
						<AlertDialogHeader>
							<AlertDialogTitle>{player.view === 'split' ? 'Reload which pane?' : 'Reload the game?'}</AlertDialogTitle>
							<AlertDialogDescription>
								{player.view === 'split' ? 'Reloading the game may lose your spot in the lobby.' : 'You may lose your spot in the lobby.'}
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel>Cancel</AlertDialogCancel>
							{player.view === 'split' ? (
								<>
									<AlertDialogAction onClick={player.onReloadStream}>Stream</AlertDialogAction>
									<AlertDialogAction onClick={player.onConfirmReloadGame}>Game</AlertDialogAction>
								</>
							) : (
								<AlertDialogAction onClick={player.onConfirmReloadGame}>Reload</AlertDialogAction>
							)}
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
				<AlertDialog open={player.fullscreenPrompt} onOpenChange={player.onFullscreenPrompt}>
					<AlertDialogContent id="fullscreenPrompt">
						<AlertDialogHeader>
							<AlertDialogTitle>Play in full screen?</AlertDialogTitle>
							<AlertDialogDescription>It hides the browser bar, leaving more room for the stream and the game. Settings can turn this question back on.</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel variant="ghost" onClick={() => player.onAskFullscreen(false)}>
								Never
							</AlertDialogCancel>
							<AlertDialogCancel>Not now</AlertDialogCancel>
							<AlertDialogAction onClick={player.onAcceptFullscreen}>Full screen</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</main>
		</TooltipProvider>
	)
}
