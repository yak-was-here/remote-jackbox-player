import { ChevronDown, ChevronLeft, ChevronRight, Dices, FunnelX, LoaderCircle, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Locale } from '@/i18n/locales'
import type { MessageKey } from '@/i18n/messages'
import { useI18n } from '@/i18n/provider'
import { MIN_PAGE_SIZE, pageSizeFor } from '@/lib/paging'
import { STREAM_SORTS, type StreamGrouping, type StreamSort } from '@/lib/storage'
import { filterByLanguage, languageOptions } from '@/lib/stream-languages'
import { gamesFor, groupByGame, sortStreams, thumbnailFor, underViewers, VIEWER_FILTERS, type ApiFailure, type TwitchStream } from '@/lib/twitch'

import { BrandHeader, HowToCorner } from './brand-header'
import { TwitchGlyph } from './twitch-glyph'
import type { PlayerController } from './use-player'

const groupings = [
	{ value: 'game', labelKey: 'find.byGame' },
	{ value: 'all', labelKey: 'find.all' },
] satisfies Array<{ value: StreamGrouping; labelKey: MessageKey }>

const sortLabels: Record<StreamSort, MessageKey> = {
	viewers: 'find.sortViewers',
	'viewers-desc': 'find.sortViewersDesc',
	name: 'find.sortName',
	'name-desc': 'find.sortNameDesc',
}

/** What to say about a failed request, in the app's language. Twitch's own message is only for developers. */
function errorKey(failure: ApiFailure): MessageKey {
	if (failure.reason === 'unauthorized') return 'twitchError.unauthorized'
	if (failure.reason === 'rate-limited') return 'twitchError.rateLimited'
	if (failure.status === 0) return 'twitchError.network'
	if (failure.status >= 200 && failure.status < 300) return 'twitchError.unexpected'
	return 'twitchError.failed'
}

/** A Twitch language code as the app's language calls it, or the code itself where the browser has no name. */
function languageName(code: string, locale: Locale, other: string): string {
	if (code === 'other') return other
	try {
		return new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code
	} catch {
		return code
	}
}

/** For a name standing on its own, as some languages write them without a capital. */
function capitalized(name: string, locale: Locale): string {
	return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
}

/** The page each list was left on, and the order and filters it was in then. */
type PagePlaces = Map<string, { listKey: string; page: number }>

/** A titled list of streams, a page at a time. Give it a new key to go back to the first page. */
function StreamSection({
	id,
	title,
	note,
	className,
	streams,
	pageSize,
	onPick,
	places,
	listKey,
}: {
	id: string
	title: string
	note?: ReactNode
	className?: string
	streams: TwitchStream[]
	pageSize: number
	onPick: (login: string) => void
	places: PagePlaces
	listKey: string
}) {
	// Comes back to the page it was on when Find was closed.
	const [page, setPage] = useState(() => (places.get(id)?.listKey === listKey ? places.get(id)!.page : 0))
	useEffect(() => {
		places.set(id, { listKey, page })
	}, [places, id, listKey, page])
	const pages = Math.ceil(streams.length / pageSize)
	// The list can get shorter while a later page is up.
	const shown = Math.min(page, pages - 1)
	const start = shown * pageSize
	const rows = streams.slice(start, start + pageSize)
	const { t } = useI18n()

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
									{t('find.viewers', { count: stream.viewer_count })} · {stream.game_name}
								</span>
							</span>
						</button>
					</li>
				))}
				{/* A short last page keeps the height of a full one, so the page buttons stay put. */}
				{pages > 1 ? Array.from({ length: pageSize - rows.length }, (_, index) => <li key={index} aria-hidden="true" className="h-18" />) : null}
			</ul>
			{pages > 1 ? (
				<nav aria-label={t('find.pagesOf', { title })} className="flex items-center justify-between gap-2">
					<Button type="button" size="sm" variant="outline" aria-label={t('find.previousPage')} disabled={shown === 0} onClick={() => setPage(shown - 1)}>
						<ChevronLeft />
					</Button>
					<span className="text-muted-foreground" aria-live="polite">
						{t('find.pageRange', { start: start + 1, end: Math.min(start + pageSize, streams.length), total: streams.length })}
					</span>
					<Button type="button" size="sm" variant="outline" aria-label={t('find.nextPage')} disabled={shown === pages - 1} onClick={() => setPage(shown + 1)}>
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
	const { t } = useI18n()
	// A refresh that starts by itself, on opening Find again, gets its whole turn too.
	useEffect(() => {
		if (player.refreshing) setTurning(true)
	}, [player.refreshing])

	return (
		<Button
			id="refreshStreamsButton"
			type="button"
			size="sm"
			variant="outline"
			aria-label={t('find.refreshLabel')}
			// Not tied to the turning, which never ends where reduced motion turns the animation off.
			disabled={player.refreshHeld || player.refreshing || player.browse.status === 'loading'}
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
			{t('find.refresh')}
		</Button>
	)
}

/** Which languages are listed. "Any language" and picked ones shut each other out. */
function LanguageMenu({ player }: { player: PlayerController }) {
	const { t, locale } = useI18n()
	const { languageFilter: filter } = player
	const name = (code: string) => capitalized(languageName(code, locale, t('find.otherLanguage')), locale)
	// A narrow conjunction keeps the commas; a Russian unit list has none.
	const summary = filter === 'any' ? t('find.anyLanguage') : new Intl.ListFormat(locale, { style: 'narrow', type: 'conjunction' }).format(filter.map(name))
	// By name, with "Other" last.
	const options = languageOptions(player.listed, filter).sort(
		(left, right) => Number(left === 'other') - Number(right === 'other') || name(left).localeCompare(name(right), locale),
	)

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button id="languageFilterButton" type="button" variant="outline" className="w-full justify-start font-normal sm:w-auto" aria-label={t('find.languageLabel', { languages: summary })}>
					<span className="min-w-0 truncate sm:max-w-48">{summary}</span>
					<ChevronDown data-icon="inline-end" className="ml-auto text-muted-foreground" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent className="w-auto min-w-(--radix-dropdown-menu-trigger-width)">
				{/* Stays open for more than one pick. */}
				<DropdownMenuCheckboxItem
					data-language="any"
					checked={filter === 'any'}
					onSelect={(event) => {
						event.preventDefault()
						player.onFindLanguage('any')
					}}
				>
					{t('find.anyLanguage')}
				</DropdownMenuCheckboxItem>
				{options.length > 0 ? <DropdownMenuSeparator /> : null}
				{options.map((code) => (
					<DropdownMenuCheckboxItem
						key={code}
						data-language={code}
						checked={filter !== 'any' && filter.includes(code)}
						onSelect={(event) => {
							event.preventDefault()
							player.onFindLanguage(code)
						}}
					>
						{name(code)}
					</DropdownMenuCheckboxItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

function StreamLists({ player, places }: { player: PlayerController; places: PagePlaces }) {
	const { browse, listed, findGrouping: grouping, findSort: sort, languageFilter: filter } = player
	const { t, locale } = useI18n()
	if (browse.status === 'loading') {
		return (
			<div role="status" className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
				<LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" />
				{t('common.loading')}
			</div>
		)
	}
	if (browse.status === 'error') return <p role="alert">{t(errorKey(browse.failure), { status: String(browse.failure.status) })}</p>

	const section = 'flex flex-col gap-1'
	// The height is unknown until the page is up, and Find is not open before that.
	const pageSize = player.height === null ? MIN_PAGE_SIZE : pageSizeFor(player.height)
	const viewers = player.viewerFilter
	const isFollowed = (stream: TwitchStream) => browse.followedIds.includes(stream.user_id)
	// By language first and then by viewers, so it can be told which of the two left nothing.
	const inLanguage = filterByLanguage(listed, filter)
	const streams = underViewers(inLanguage, viewers)
	const followed = streams.filter(isFollowed)
	// A picked language that every live stream is in hides nothing, so it is not spoken of.
	const languageHides = inLanguage.length < listed.length
	// The low-quality filter can hide a followed channel too.
	const followedHidden = browse.streams.some((stream) => isFollowed(stream) && !listed.includes(stream))
	const filterNote = viewers === null && !languageHides && !followedHidden ? null : <p className="text-xs text-muted-foreground italic">{t('find.filterNote')}</p>
	// The picked languages in words, for saying that nothing is in them.
	const languages =
		filter === 'any' ? '' : new Intl.ListFormat(locale, { type: 'disjunction' }).format(filter.map((code) => languageName(code, locale, t('find.otherLanguage'))))
	// A new order or filter starts each list at its first page again.
	const listKey = `${sort}-${viewers}-${String(filter)}`

	// Why no followed channel is listed.
	const liveFollowed = browse.streams.filter(isFollowed)
	const noneFollowed =
		liveFollowed.length === 0
			? t('find.followedNone')
			: viewers !== null && underViewers(liveFollowed, viewers).length === 0
				? t('find.followedUnder', { count: viewers })
				: filterByLanguage(liveFollowed, filter).length === 0
					? t('find.followedNoneIn', { languages })
					: t('find.followedNoneMatch')
	// When the filters leave nothing: one message, and the button that brings something back.
	const nothing =
		viewers !== null && inLanguage.length > 0
			? {
					id: 'anyViewersButton',
					text: languageHides ? t('find.noneUnderIn', { count: viewers, languages }) : t('find.noneUnder', { count: viewers }),
					label: t('find.showAnyViewers'),
					widen: () => player.onViewerFilter(null),
				}
			: underViewers(listed, viewers).length > 0
				? { id: 'anyLanguageButton', text: t('find.noneLiveIn', { languages }), label: t('find.showAnyLanguage'), widen: () => player.onFindLanguage('any') }
				: {
						id: 'allStreamsButton',
						text: t('find.noneLiveIn', { languages }),
						label: t('find.showAll'),
						widen: () => {
							player.onViewerFilter(null)
							player.onFindLanguage('any')
						},
					}

	return (
		<>
			{browse.followedProblem === null && followed.length > 0 ? (
				<StreamSection
					key={`followed-${listKey}`}
					id="followedStreams"
					title={t('find.followed')}
					note={filterNote}
					className={section}
					streams={sortStreams(followed, sort)}
					pageSize={pageSize}
					onPick={player.onPickStream}
					places={places}
					listKey={listKey}
				/>
			) : (
				<section id="followedStreams" aria-labelledby="followedStreams-title" className={section}>
					<h3 id="followedStreams-title" className="font-medium">
						{t('find.followed')}
					</h3>
					{browse.followedProblem === null ? filterNote : null}
					{browse.followedProblem === 'access' ? (
						<Button id="authorizeTwitchAccessButton" type="button" size="sm" variant="outline" className="self-start" onClick={player.onAuthorize}>
							{t('find.allowFollows')} <TwitchGlyph data-icon="inline-end" />
						</Button>
					) : browse.followedProblem === 'error' ? (
						<p className="text-muted-foreground">{t('find.followedError')}</p>
					) : (
						<p className="text-muted-foreground">{noneFollowed}</p>
					)}
				</section>
			)}
			{listed.length === 0 ? (
				<p className="text-muted-foreground">{t('find.noneLive')}</p>
			) : streams.length === 0 ? (
				<div id="noStreamsListed" className="flex flex-col items-start gap-2">
					<p className="text-muted-foreground">{nothing.text}</p>
					<Button id={nothing.id} type="button" size="sm" variant="outline" onClick={nothing.widen}>
						{nothing.label}
					</Button>
				</div>
			) : grouping === 'all' ? (
				<StreamSection
					key={`all-${listKey}`}
					id="allStreams"
					title={t('find.allStreams')}
					className={section}
					streams={sortStreams(streams, sort)}
					pageSize={pageSize}
					onPick={player.onPickStream}
					places={places}
					listKey={listKey}
				/>
			) : (
				groupByGame(streams, gamesFor(player.includeNaughty), sort).map((group) => (
					<StreamSection
						key={`${group.gameId}-${listKey}`}
						id={`game-${group.gameId}`}
						title={group.gameName}
						className={`gameStreams ${section}`}
						streams={group.streams}
						pageSize={pageSize}
						onPick={player.onPickStream}
						places={places}
						listKey={listKey}
					/>
				))
			)}
		</>
	)
}

export function FindDialog({ player }: { player: PlayerController }) {
	const { t } = useI18n()
	// Where the lists were left, held here while the dialog's content is gone.
	const places = useRef<PagePlaces>(new Map())
	const scrolled = useRef(0)
	const restoreScroll = useCallback((element: HTMLDivElement | null) => {
		if (element) element.scrollTop = scrolled.current
	}, [])
	const filterLabel = (limit: number | null) => (limit === null ? t('find.viewersAny') : t('find.viewersUnder', { count: limit }))
	// Says what size of stream the button will join.
	const nothingToPick = player.browse.status !== 'ready' || underViewers(filterByLanguage(player.listed, player.languageFilter), player.viewerFilter).length === 0

	return (
		// Waits for the full screen question and the Brave notice, so they are never up together.
		<Dialog open={player.findOpen && !player.fullscreenPrompt && !player.braveNotice} onOpenChange={player.onFindOpenChange}>
			<DialogContent
				id="find"
				className="flex max-h-[85dvh] flex-col sm:max-w-xl"
				// It opens by itself, so nothing in it should look picked already.
				onOpenAutoFocus={(event) => {
					event.preventDefault()
					;(event.target as HTMLElement).focus()
				}}
			>
				{/* This is the first thing a new visitor sees, so it says whose it is. */}
				<BrandHeader title={t('find.title')} description={t('find.description')} />
				{/* Only this scrolls, so the title and close button stay. */}
				<div className="-mx-4 -my-2 flex min-h-0 flex-col">
				<ScrollArea id="findBody" className="px-4 py-2" ref={restoreScroll} onScroll={(event) => (scrolled.current = event.currentTarget.scrollTop)}>
					{player.authed ? (
						<>
							<Button id="pickStreamButton" type="button" className="shrink-0" disabled={nothingToPick} onClick={player.onPickForMe}>
								<Dices data-icon="inline-start" /> {t('find.joinRandom')}
							</Button>
							<div className="flex flex-col gap-2">
								{/* What is listed, then the order it is listed in. */}
								<div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
									<Select value={String(player.viewerFilter)} onValueChange={(value) => player.onViewerFilter(VIEWER_FILTERS.find((limit) => String(limit) === value) ?? null)}>
										<SelectTrigger id="viewerFilterSelect" aria-label={t('find.filterViewers')} className="w-full sm:flex-1">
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
									<LanguageMenu player={player} />
									<Select value={player.findSort} onValueChange={(value) => player.onFindSort(STREAM_SORTS.find((sort) => sort === value) ?? 'viewers')}>
										<SelectTrigger id="sortSelect" aria-label={t('find.sort')} className="w-full sm:flex-1">
											<SelectValue />
										</SelectTrigger>
										<SelectContent position="popper" align="end">
											{STREAM_SORTS.map((value) => (
												<SelectItem key={value} value={value}>
													{t(sortLabels[value])}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
								<div className="flex flex-wrap items-center gap-2">
									<div role="group" aria-label={t('find.group')} className="flex gap-2">
										{groupings.map((option) => (
											<Button
												key={option.value}
												type="button"
												size="sm"
												variant={player.findGrouping === option.value ? 'default' : 'outline'}
												aria-pressed={player.findGrouping === option.value}
												onClick={() => player.onFindGrouping(option.value)}
											>
												{t(option.labelKey)}
											</Button>
										))}
									</div>
									<div className="ml-auto flex gap-2">
										<Button id="resetFiltersButton" type="button" size="icon-sm" variant="outline" aria-label={t('find.resetFilters')} onClick={player.onResetFindFilters}>
											<FunnelX />
										</Button>
										<RefreshButton player={player} />
									</div>
								</div>
							</div>
							<StreamLists player={player} places={places.current} />
						</>
					) : (
						<div className="flex flex-col items-center gap-3 text-center">
							<p>{t('find.connectPrompt')}</p>
							<Button id="findConnectButton" type="button" onClick={player.onConnectToFind}>
								{t('common.connect')} <TwitchGlyph data-icon="inline-end" />
							</Button>
						</div>
					)}
				</ScrollArea>
				</div>
				<HowToCorner onClick={player.onHowTo} />
			</DialogContent>
		</Dialog>
	)
}
