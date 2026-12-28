import { ChevronLeft, ChevronRight, Dices, LoaderCircle, RefreshCw } from 'lucide-react'
import { useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PAGE_SIZE } from '@/lib/paging'
import { STREAM_SORTS, type StreamGrouping, type StreamSort } from '@/lib/storage'
import { formatViewerCount, gamesFor, groupByGame, sortStreams, thumbnailFor, type TwitchStream } from '@/lib/twitch'

import { TwitchGlyph } from './twitch-glyph'
import type { PlayerController } from './use-player'

const groupings = [
	{ value: 'game', label: 'By game' },
	{ value: 'all', label: 'All' },
] satisfies Array<{ value: StreamGrouping; label: string }>

const sortLabels: Record<StreamSort, string> = {
	viewers: 'Viewers: low to high',
	'viewers-desc': 'Viewers: high to low',
	name: 'Name: A to Z',
	'name-desc': 'Name: Z to A',
}

/** A titled list of streams, a page at a time. Give it a new key to go back to the first page. */
function StreamSection({
	id,
	title,
	className,
	streams,
	onPick,
}: {
	id: string
	title: string
	className?: string
	streams: TwitchStream[]
	onPick: (login: string) => void
}) {
	const [page, setPage] = useState(0)
	const sectionRef = useRef<HTMLElement>(null)
	const pages = Math.ceil(streams.length / PAGE_SIZE)
	// The list can get shorter while a later page is up.
	const shown = Math.min(page, pages - 1)
	const start = shown * PAGE_SIZE

	function turn(to: number) {
		setPage(to)
		// The buttons are below the list, so start the new page from its title.
		sectionRef.current?.scrollIntoView({ block: 'start' })
	}

	return (
		<section ref={sectionRef} id={id} aria-labelledby={`${id}-title`} className={className}>
			<h3 id={`${id}-title`} className="font-medium">
				{title}
			</h3>
			<ul className="flex flex-col">
				{streams.slice(start, start + PAGE_SIZE).map((stream) => (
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
									{formatViewerCount(stream.viewer_count)} · {stream.game_name}
								</span>
							</span>
						</button>
					</li>
				))}
			</ul>
			{pages > 1 ? (
				<nav aria-label={`Pages of ${title}`} className="flex items-center justify-between gap-2">
					<Button type="button" size="sm" variant="outline" aria-label="Previous page" disabled={shown === 0} onClick={() => turn(shown - 1)}>
						<ChevronLeft />
					</Button>
					<span className="text-muted-foreground" aria-live="polite">
						{start + 1}-{Math.min(start + PAGE_SIZE, streams.length)} of {streams.length}
					</span>
					<Button type="button" size="sm" variant="outline" aria-label="Next page" disabled={shown === pages - 1} onClick={() => turn(shown + 1)}>
						<ChevronRight />
					</Button>
				</nav>
			) : null}
		</section>
	)
}

function StreamLists({ player }: { player: PlayerController }) {
	const { browse, findGrouping: grouping, findSort: sort } = player
	if (browse.status === 'loading') {
		return (
			<div role="status" className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
				<LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" />
				Loading
			</div>
		)
	}
	if (browse.status === 'error') return <p role="alert">{browse.message}</p>

	const section = 'flex flex-col gap-1'
	const followed = browse.streams.filter((stream) => browse.followedIds.includes(stream.user_id))

	return (
		<>
			{browse.followedProblem === null && followed.length > 0 ? (
				<StreamSection
					key={`followed-${sort}`}
					id="followedStreams"
					title="Channels you follow"
					className={section}
					streams={sortStreams(followed, sort)}
					onPick={player.onPickStream}
				/>
			) : (
				<section id="followedStreams" aria-labelledby="followedStreams-title" className={section}>
					<h3 id="followedStreams-title" className="font-medium">
						Channels you follow
					</h3>
					{browse.followedProblem === 'access' ? (
						<Button id="authorizeTwitchAccessButton" type="button" size="sm" variant="outline" className="self-start" onClick={player.onAuthorize}>
							Allow access to your follows <TwitchGlyph data-icon="inline-end" />
						</Button>
					) : browse.followedProblem === 'error' ? (
						<p className="text-muted-foreground">Could not load the channels you follow.</p>
					) : (
						<p className="text-muted-foreground">None of them are playing a Jackbox game.</p>
					)}
				</section>
			)}
			{browse.streams.length === 0 ? (
				<p className="text-muted-foreground">No Jackbox streams are live right now.</p>
			) : grouping === 'all' ? (
				<StreamSection
					key={`all-${sort}`}
					id="allStreams"
					title="All streams"
					className={section}
					streams={sortStreams(browse.streams, sort)}
					onPick={player.onPickStream}
				/>
			) : (
				groupByGame(browse.streams, gamesFor(player.includeNaughty), sort).map((group) => (
					<StreamSection
						key={`${group.gameId}-${sort}`}
						id={`game-${group.gameId}`}
						title={group.gameName}
						className={`gameStreams ${section}`}
						streams={group.streams}
						onPick={player.onPickStream}
					/>
				))
			)}
		</>
	)
}

export function FindDialog({ player }: { player: PlayerController }) {
	const preference = player.viewerLimit === null ? 'No viewer preference.' : `Prefers streams with ${player.viewerLimit} or less viewers.`
	const nothingToPick = player.browse.status !== 'ready' || player.browse.streams.length === 0

	return (
		// Waits for the full screen question and the blocker warning, so they are never up together.
		<Dialog open={player.findOpen && !player.fullscreenPrompt && !player.blockerPrompt} onOpenChange={player.onFindOpenChange}>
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
								<Button id="pickStreamButton" type="button" disabled={nothingToPick} onClick={player.onPickForMe}>
									<Dices data-icon="inline-start" /> Pick one for me
								</Button>
								<p className="text-muted-foreground">
									{preference}{' '}
									<Button id="viewerSettingLink" type="button" variant="link" className="h-auto p-0 underline" onClick={player.onViewerSetting}>
										Change
									</Button>
								</p>
							</div>
							<div className="flex flex-col gap-2">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div role="group" aria-label="Group streams" className="flex gap-2">
										{groupings.map((option) => (
											<Button
												key={option.value}
												type="button"
												size="sm"
												variant={player.findGrouping === option.value ? 'default' : 'outline'}
												aria-pressed={player.findGrouping === option.value}
												onClick={() => player.onFindGrouping(option.value)}
											>
												{option.label}
											</Button>
										))}
									</div>
									<Select value={player.findSort} onValueChange={(value) => player.onFindSort(STREAM_SORTS.find((sort) => sort === value) ?? 'viewers')}>
										<SelectTrigger id="sortSelect" aria-label="Sort streams" className="ml-auto shrink-0">
											<SelectValue />
										</SelectTrigger>
										<SelectContent position="popper" align="end">
											{STREAM_SORTS.map((value) => (
												<SelectItem key={value} value={value}>
													{sortLabels[value]}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
								<Button
									id="refreshStreamsButton"
									type="button"
									className="self-end"
									size="icon-sm"
									variant="outline"
									aria-label="Refresh streams"
									disabled={player.refreshing || player.browse.status === 'loading'}
									onClick={player.onRefreshStreams}
								>
									<RefreshCw className={player.refreshing ? 'animate-spin motion-reduce:animate-none' : undefined} />
								</Button>
							</div>
							<StreamLists player={player} />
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
