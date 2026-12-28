import { LoaderCircle, Search } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { byViewers, formatViewerCount, gamesFor, groupByGame, thumbnailFor, type TwitchStream } from '@/lib/twitch'

import { TwitchGlyph } from './twitch-glyph'
import type { PlayerController } from './use-player'

const orders = [
	{ value: 'viewers', label: 'By viewers' },
	{ value: 'game', label: 'By game' },
] as const

type Order = (typeof orders)[number]['value']

function StreamRows({ streams, onPick }: { streams: TwitchStream[]; onPick: (login: string) => void }) {
	return (
		<ul className="flex flex-col">
			{streams.map((stream) => (
				<li key={stream.user_id}>
					<button
						type="button"
						className="findStream flex w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-secondary"
						data-stream-name={stream.user_login}
						onClick={() => onPick(stream.user_login)}
					>
						<img src={thumbnailFor(stream)} alt="" width={160} height={90} loading="lazy" className="h-auto w-24 shrink-0 rounded bg-muted" />
						<span className="flex min-w-0 flex-1 flex-col">
							<span className="truncate font-medium">{stream.user_name}</span>
							<span className="truncate text-muted-foreground">{stream.title}</span>
							<span className="truncate text-xs">
								{stream.game_name} · {formatViewerCount(stream.viewer_count)}
							</span>
						</span>
					</button>
				</li>
			))}
		</ul>
	)
}

function StreamLists({ player, order }: { player: PlayerController; order: Order }) {
	const { browse } = player
	if (browse.status === 'loading') {
		return (
			<div role="status" className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
				<LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" />
				Loading
			</div>
		)
	}
	if (browse.status === 'error') return <p role="alert">{browse.message}</p>

	// A followed channel is listed once, at the top.
	const followed = new Set(browse.followed.map((stream) => stream.user_id))
	const others = browse.all.filter((stream) => !followed.has(stream.user_id))

	return (
		<>
			<section id="followedStreams" aria-labelledby="followedHeading" className="flex flex-col gap-1">
				<h3 id="followedHeading" className="font-medium">
					Channels you follow
				</h3>
				{browse.followedProblem === 'access' ? (
					<Button id="authorizeTwitchAccessButton" type="button" size="sm" variant="outline" className="self-start" onClick={player.onAuthorize}>
						Allow access to your follows <TwitchGlyph data-icon="inline-end" />
					</Button>
				) : browse.followedProblem === 'error' ? (
					<p className="text-muted-foreground">Could not load the channels you follow.</p>
				) : browse.followed.length === 0 ? (
					<p className="text-muted-foreground">None of them are playing a Jackbox game.</p>
				) : (
					<StreamRows streams={byViewers(browse.followed)} onPick={player.onPickStream} />
				)}
			</section>
			{browse.all.length === 0 ? (
				<p className="text-muted-foreground">No Jackbox streams are live right now.</p>
			) : order === 'viewers' ? (
				<section id="allStreams" aria-labelledby="allHeading" className="flex flex-col gap-1">
					<h3 id="allHeading" className="font-medium">
						All streams
					</h3>
					<StreamRows streams={byViewers(others)} onPick={player.onPickStream} />
				</section>
			) : (
				groupByGame(others, gamesFor(player.includeNaughty)).map((group) => (
					<section key={group.gameId} aria-labelledby={`game-${group.gameId}`} className="gameStreams flex flex-col gap-1">
						<h3 id={`game-${group.gameId}`} className="font-medium">
							{group.gameName}
						</h3>
						<StreamRows streams={group.streams} onPick={player.onPickStream} />
					</section>
				))
			)}
		</>
	)
}

export function FindDialog({ player }: { player: PlayerController }) {
	const [order, setOrder] = useState<Order>('viewers')
	const preference = player.viewerLimit === null ? 'No viewer preference.' : `Prefers streams with ${player.viewerLimit} or less viewers.`

	return (
		// Waits for the full screen question, so the two are never up together.
		<Dialog open={player.findOpen && !player.fullscreenPrompt} onOpenChange={player.onFindOpenChange}>
			<DialogContent id="find" className="flex max-h-[85dvh] flex-col sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>Find a stream</DialogTitle>
					<DialogDescription className="sr-only">Live Jackbox streams on Twitch.</DialogDescription>
				</DialogHeader>
				{/* Only this scrolls, so the title and close button stay. */}
				<div id="findBody" className="-mx-4 -my-2 flex min-h-0 flex-col gap-4 overflow-y-auto px-4 py-2">
					{player.authed ? (
						<>
							<div className="flex flex-col gap-1">
								<Button id="pickStreamButton" type="button" disabled={player.searching} onClick={player.onPickForMe}>
									<Search data-icon="inline-start" /> {player.searching ? 'Finding...' : 'Pick one for me'}
								</Button>
								<p className="text-muted-foreground">
									{preference}{' '}
									<Button id="viewerSettingLink" type="button" variant="link" className="h-auto p-0 underline" onClick={player.onViewerSetting}>
										Change
									</Button>
								</p>
								{player.findMessage ? <p role="alert">{player.findMessage}</p> : null}
							</div>
							<div role="group" aria-label="Order streams" className="flex gap-2">
								{orders.map((option) => (
									<Button key={option.value} type="button" size="sm" variant={order === option.value ? 'default' : 'outline'} aria-pressed={order === option.value} onClick={() => setOrder(option.value)}>
										{option.label}
									</Button>
								))}
							</div>
							<StreamLists player={player} order={order} />
						</>
					) : (
						<div className="flex flex-col items-center gap-3 text-center">
							<p>Connect your Twitch account to find and browse streams.</p>
							<Button id="findConnectButton" type="button" onClick={player.onConnectToFind}>
								Connect <TwitchGlyph data-icon="inline-end" />
							</Button>
						</div>
					)}
				</div>
			</DialogContent>
		</Dialog>
	)
}
