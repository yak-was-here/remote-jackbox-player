import { ChevronLeft, ChevronRight, CircleHelp, Dices, LoaderCircle, RefreshCw } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MIN_PAGE_SIZE, pageSizeFor } from '@/lib/paging'
import { STREAM_SORTS, type StreamGrouping, type StreamSort } from '@/lib/storage'
import { formatViewerCount, gamesFor, groupByGame, sortStreams, thumbnailFor, underViewers, VIEWER_FILTERS, type TwitchStream } from '@/lib/twitch'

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

const filterLabel = (limit: number | null) => (limit === null ? 'Any viewer count' : `Under ${limit} viewers`)

/** A titled list of streams, a page at a time. Give it a new key to go back to the first page. */
function StreamSection({
	id,
	title,
	note,
	className,
	streams,
	pageSize,
	onPick,
}: {
	id: string
	title: string
	note?: ReactNode
	className?: string
	streams: TwitchStream[]
	pageSize: number
	onPick: (login: string) => void
}) {
	const [page, setPage] = useState(0)
	const pages = Math.ceil(streams.length / pageSize)
	// The list can get shorter while a later page is up.
	const shown = Math.min(page, pages - 1)
	const start = shown * pageSize
	const rows = streams.slice(start, start + pageSize)

	// Fetches the next page's pictures ahead of time, so they are there when it is turned to.
	const upcoming = streams
		.slice(start + pageSize, start + 2 * pageSize)
		.map((stream) => thumbnailFor(stream))
		.join('\n')
	useEffect(() => {
		for (const url of upcoming.split('\n').filter(Boolean)) new Image().src = url
	}, [upcoming])

	return (
		<section id={id} aria-labelledby={`${id}-title`} className={className}>
			<h3 id={`${id}-title`} className="font-medium">
				{title}
			</h3>
			{note}
			<ul className="flex flex-col">
				{rows.map((stream) => (
					<li key={stream.user_id}>
						<button
							type="button"
							className="findStream flex min-h-18 w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-secondary"
							data-stream-name={stream.user_login}
							onClick={() => onPick(stream.user_login)}
						>
							<img src={thumbnailFor(stream)} alt="" width={160} height={90} className="h-auto w-24 shrink-0 rounded bg-muted" />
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
				{/* A short last page keeps the height of a full one, so the page buttons stay put. */}
				{pages > 1 ? Array.from({ length: pageSize - rows.length }, (_, index) => <li key={index} aria-hidden="true" className="h-18" />) : null}
			</ul>
			{pages > 1 ? (
				<nav aria-label={`Pages of ${title}`} className="flex items-center justify-between gap-2">
					<Button type="button" size="sm" variant="outline" aria-label="Previous page" disabled={shown === 0} onClick={() => setPage(shown - 1)}>
						<ChevronLeft />
					</Button>
					<span className="text-muted-foreground" aria-live="polite">
						{start + 1}-{Math.min(start + pageSize, streams.length)} of {streams.length}
					</span>
					<Button type="button" size="sm" variant="outline" aria-label="Next page" disabled={shown === pages - 1} onClick={() => setPage(shown + 1)}>
						<ChevronRight />
					</Button>
				</nav>
			) : null}
		</section>
	)
}

function RefreshButton({ player }: { player: PlayerController }) {
	// Keeps the icon turning after a quick answer, until the turn it is on is done.
	const [turning, setTurning] = useState(false)

	return (
		<Button
			id="refreshStreamsButton"
			type="button"
			className="ml-auto"
			size="sm"
			variant="outline"
			aria-label="Refresh streams"
			// Not tied to the turning, which never ends where reduced motion turns the animation off.
			disabled={player.refreshHeld || player.browse.status === 'loading'}
			onClick={() => {
				setTurning(true)
				player.onRefreshStreams()
			}}
		>
			<RefreshCw
				className={turning || player.refreshing ? 'animate-spin motion-reduce:animate-none' : undefined}
				onAnimationIteration={() => {
					if (!player.refreshing) setTurning(false)
				}}
			/>
			Refresh
		</Button>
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
	// The height is unknown until the page is up, and Find is not open before that.
	const pageSize = player.height === null ? MIN_PAGE_SIZE : pageSizeFor(player.height)
	const filter = player.viewerFilter
	const filterNote = filter === null ? null : <p className="text-xs text-muted-foreground italic">Filters may hide some channels you follow.</p>
	const streams = underViewers(browse.streams, filter)
	const followed = streams.filter((stream) => browse.followedIds.includes(stream.user_id))
	const followsHidden = followed.length === 0 && browse.streams.some((stream) => browse.followedIds.includes(stream.user_id))

	return (
		<>
			{browse.followedProblem === null && followed.length > 0 ? (
				<StreamSection
					key={`followed-${sort}-${filter}`}
					id="followedStreams"
					title="Channels you follow"
					note={filterNote}
					className={section}
					streams={sortStreams(followed, sort)}
					pageSize={pageSize}
					onPick={player.onPickStream}
				/>
			) : (
				<section id="followedStreams" aria-labelledby="followedStreams-title" className={section}>
					<h3 id="followedStreams-title" className="font-medium">
						Channels you follow
					</h3>
					{browse.followedProblem === null ? filterNote : null}
					{browse.followedProblem === 'access' ? (
						<Button id="authorizeTwitchAccessButton" type="button" size="sm" variant="outline" className="self-start" onClick={player.onAuthorize}>
							Allow access to your follows <TwitchGlyph data-icon="inline-end" />
						</Button>
					) : browse.followedProblem === 'error' ? (
						<p className="text-muted-foreground">Could not load the channels you follow.</p>
					) : (
						<p className="text-muted-foreground">{followsHidden ? `None of them have under ${filter} viewers.` : 'None of them are playing a Jackbox game.'}</p>
					)}
				</section>
			)}
			{browse.streams.length === 0 ? (
				<p className="text-muted-foreground">No Jackbox streams are live right now.</p>
			) : streams.length === 0 ? (
				<div className="flex flex-col items-start gap-2">
					<p className="text-muted-foreground">No Jackbox streams under {filter} viewers right now.</p>
					<Button id="anyViewersButton" type="button" size="sm" variant="outline" onClick={() => player.onViewerFilter(null)}>
						Show any viewer count
					</Button>
				</div>
			) : grouping === 'all' ? (
				<StreamSection
					key={`all-${sort}-${filter}`}
					id="allStreams"
					title="All streams"
					className={section}
					streams={sortStreams(streams, sort)}
					pageSize={pageSize}
					onPick={player.onPickStream}
				/>
			) : (
				groupByGame(streams, gamesFor(player.includeNaughty), sort).map((group) => (
					<StreamSection
						key={`${group.gameId}-${sort}-${filter}`}
						id={`game-${group.gameId}`}
						title={group.gameName}
						className={`gameStreams ${section}`}
						streams={group.streams}
						pageSize={pageSize}
					onPick={player.onPickStream}
					/>
				))
			)}
		</>
	)
}

export function FindDialog({ player }: { player: PlayerController }) {
	const nothingToPick = player.browse.status !== 'ready' || underViewers(player.browse.streams, player.viewerFilter).length === 0

	return (
		// Waits for the full screen question and the Brave notice, so they are never up together.
		<Dialog open={player.findOpen && !player.fullscreenPrompt && !player.braveNotice} onOpenChange={player.onFindOpenChange}>
			<DialogContent id="find" className="flex max-h-[85dvh] flex-col sm:max-w-xl">
				{/* This is the first thing a new visitor sees, so it says whose it is. */}
				<DialogHeader className="flex-row items-center gap-2 pr-14">
					<img src="/icons/icon.svg" alt="" width={36} height={36} className="shrink-0" />
					<div className="flex min-w-0 flex-col gap-1">
						<p className="font-heading text-base leading-none font-bold">Remote Jackbox Player</p>
						<DialogTitle className="text-sm font-normal text-muted-foreground">Find a stream</DialogTitle>
					</div>
					<DialogDescription className="sr-only">Live Jackbox streams on Twitch.</DialogDescription>
				</DialogHeader>
				{/* Only this scrolls, so the title and close button stay. */}
				<div className="-mx-4 -my-2 flex min-h-0 flex-col">
				<ScrollArea id="findBody" className="px-4 py-2">
					{player.authed ? (
						<>
							<Button id="pickStreamButton" type="button" className="shrink-0" disabled={nothingToPick} onClick={player.onPickForMe}>
								<Dices data-icon="inline-start" /> Join random stream
							</Button>
							<div className="flex flex-col gap-2">
								{/* What is listed, then the order it is listed in. */}
								<div className="flex flex-col gap-2 sm:flex-row">
									<Select value={String(player.viewerFilter)} onValueChange={(value) => player.onViewerFilter(VIEWER_FILTERS.find((limit) => String(limit) === value) ?? null)}>
										<SelectTrigger id="viewerFilterSelect" aria-label="Filter by viewers" className="w-full sm:flex-1">
											<SelectValue />
										</SelectTrigger>
										<SelectContent position="popper" align="start">
											{VIEWER_FILTERS.map((limit) => (
												<SelectItem key={String(limit)} value={String(limit)}>
													{filterLabel(limit)}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<Select value={player.findSort} onValueChange={(value) => player.onFindSort(STREAM_SORTS.find((sort) => sort === value) ?? 'viewers')}>
										<SelectTrigger id="sortSelect" aria-label="Sort streams" className="w-full sm:flex-1">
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
								<div className="flex items-center gap-2">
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
									<RefreshButton player={player} />
								</div>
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
				</ScrollArea>
				</div>
				<Button id="findHowToButton" type="button" variant="ghost" size="icon-sm" className="absolute top-2 right-10" aria-label="How-to" title="How-to" onClick={player.onHowTo}>
					<CircleHelp />
				</Button>
			</DialogContent>
		</Dialog>
	)
}
