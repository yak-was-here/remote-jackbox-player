import { ChevronLeft, ChevronRight, Dices, Languages, LoaderCircle, RefreshCw } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Locale } from '@/i18n/locales'
import type { MessageKey } from '@/i18n/messages'
import { useI18n } from '@/i18n/provider'
import { PAGE_SIZE } from '@/lib/paging'
import { STREAM_SORTS, type StreamGrouping, type StreamSort } from '@/lib/storage'
import { filterByLanguage, languageOptions } from '@/lib/stream-languages'
import { gamesFor, groupByGame, sortStreams, thumbnailFor, type ApiFailure, type TwitchStream } from '@/lib/twitch'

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
	const pages = Math.ceil(streams.length / PAGE_SIZE)
	// The list can get shorter while a later page is up.
	const shown = Math.min(page, pages - 1)
	const start = shown * PAGE_SIZE
	const rows = streams.slice(start, start + PAGE_SIZE)
	const { t } = useI18n()

	return (
		<section id={id} aria-labelledby={`${id}-title`} className={className}>
			<h3 id={`${id}-title`} className="font-medium">
				{title}
			</h3>
			<ul className="flex flex-col">
				{rows.map((stream) => (
					<li key={stream.user_id}>
						<button
							type="button"
							className="findStream flex min-h-18 w-full cursor-pointer items-center gap-3 rounded-lg p-2 text-left hover:bg-secondary"
							data-stream-name={stream.user_login}
							onClick={() => onPick(stream.user_login)}
						>
							<img src={thumbnailFor(stream)} alt="" width={160} height={90} loading="lazy" className="h-auto w-24 shrink-0 rounded bg-muted" />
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
				{pages > 1 ? Array.from({ length: PAGE_SIZE - rows.length }, (_, index) => <li key={index} aria-hidden="true" className="h-18" />) : null}
			</ul>
			{pages > 1 ? (
				<nav aria-label={t('find.pagesOf', { title })} className="flex items-center justify-between gap-2">
					<Button type="button" size="sm" variant="outline" aria-label={t('find.previousPage')} disabled={shown === 0} onClick={() => setPage(shown - 1)}>
						<ChevronLeft />
					</Button>
					<span className="text-muted-foreground" aria-live="polite">
						{t('find.pageRange', { start: start + 1, end: Math.min(start + PAGE_SIZE, streams.length), total: streams.length })}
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

	return (
		<Button
			id="refreshStreamsButton"
			type="button"
			className="w-full sm:w-auto sm:self-end"
			size="sm"
			variant="outline"
			aria-label={t('find.refreshLabel')}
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
			{t('find.refresh')}
		</Button>
	)
}

/** Which languages are listed. "Any language" and picked ones shut each other out. */
function LanguageMenu({ player }: { player: PlayerController }) {
	const { t, locale } = useI18n()
	const { browse, languageFilter: filter } = player
	const name = (code: string) => capitalized(languageName(code, locale, t('find.otherLanguage')), locale)
	// A narrow conjunction keeps the commas; a Russian unit list has none.
	const summary = filter === 'any' ? t('find.anyLanguage') : new Intl.ListFormat(locale, { style: 'narrow', type: 'conjunction' }).format(filter.map(name))
	// By name, with "Other" last.
	const options = languageOptions(browse.status === 'ready' ? browse.streams : [], filter).sort(
		(left, right) => Number(left === 'other') - Number(right === 'other') || name(left).localeCompare(name(right), locale),
	)

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button id="languageFilterButton" type="button" size="sm" variant="outline" className="w-full sm:w-auto" aria-label={t('find.languageLabel', { languages: summary })}>
					<Languages data-icon="inline-start" />
					<span className="min-w-0 truncate sm:max-w-48">{summary}</span>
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

function StreamLists({ player }: { player: PlayerController }) {
	const { browse, findGrouping: grouping, findSort: sort, languageFilter: filter } = player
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
	const streams = filterByLanguage(browse.streams, filter)
	const isFollowed = (stream: TwitchStream) => browse.followedIds.includes(stream.user_id)
	const followed = streams.filter(isFollowed)
	// The picked languages in words, for saying that nothing is in them.
	const languages =
		filter === 'any' ? '' : new Intl.ListFormat(locale, { type: 'disjunction' }).format(filter.map((code) => languageName(code, locale, t('find.otherLanguage'))))
	// A new order or filter starts each list at its first page again.
	const listKey = `${sort}-${String(filter)}`

	return (
		<>
			{browse.followedProblem === null && followed.length > 0 ? (
				<StreamSection
					key={`followed-${listKey}`}
					id="followedStreams"
					title={t('find.followed')}
					className={section}
					streams={sortStreams(followed, sort)}
					onPick={player.onPickStream}
				/>
			) : (
				<section id="followedStreams" aria-labelledby="followedStreams-title" className={section}>
					<h3 id="followedStreams-title" className="font-medium">
						{t('find.followed')}
					</h3>
					{browse.followedProblem === 'access' ? (
						<Button id="authorizeTwitchAccessButton" type="button" size="sm" variant="outline" className="self-start" onClick={player.onAuthorize}>
							{t('find.allowFollows')} <TwitchGlyph data-icon="inline-end" />
						</Button>
					) : browse.followedProblem === 'error' ? (
						<p className="text-muted-foreground">{t('find.followedError')}</p>
					) : (
						<p className="text-muted-foreground">{browse.streams.some(isFollowed) ? t('find.followedNoneIn', { languages }) : t('find.followedNone')}</p>
					)}
				</section>
			)}
			{browse.streams.length === 0 ? (
				<p className="text-muted-foreground">{t('find.noneLive')}</p>
			) : streams.length === 0 ? (
				<div id="noStreamsInLanguage" className="flex flex-col items-start gap-2">
					<p className="text-muted-foreground">{t('find.noneLiveIn', { languages })}</p>
					<Button id="anyLanguageButton" type="button" size="sm" variant="outline" onClick={() => player.onFindLanguage('any')}>
						{t('find.showAnyLanguage')}
					</Button>
				</div>
			) : grouping === 'all' ? (
				<StreamSection
					key={`all-${listKey}`}
					id="allStreams"
					title={t('find.allStreams')}
					className={section}
					streams={sortStreams(streams, sort)}
					onPick={player.onPickStream}
				/>
			) : (
				groupByGame(streams, gamesFor(player.includeNaughty), sort).map((group) => (
					<StreamSection
						key={`${group.gameId}-${listKey}`}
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
	const { t } = useI18n()
	const preference = player.viewerLimit === null ? t('find.noPreference') : t('find.prefers', { count: player.viewerLimit })
	const nothingToPick = player.browse.status !== 'ready' || filterByLanguage(player.browse.streams, player.languageFilter).length === 0

	return (
		// Waits for the full screen question and the Brave notice, so they are never up together.
		<Dialog open={player.findOpen && !player.fullscreenPrompt && !player.braveNotice} onOpenChange={player.onFindOpenChange}>
			<DialogContent id="find" className="flex max-h-[85dvh] flex-col sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>{t('find.title')}</DialogTitle>
					<DialogDescription className="sr-only">{t('find.description')}</DialogDescription>
				</DialogHeader>
				{/* Only this scrolls, so the title and close button stay. */}
				<div id="findBody" className="-mx-4 -my-2 flex min-h-0 flex-col gap-4 overflow-y-auto px-4 py-2">
					{player.authed ? (
						<>
							<div className="flex flex-col gap-1">
								<Button id="pickStreamButton" type="button" disabled={nothingToPick} onClick={player.onPickForMe}>
									<Dices data-icon="inline-start" /> {t('find.pick')}
								</Button>
								<p className="text-muted-foreground">
									{preference}{' '}
									<Button id="viewerSettingLink" type="button" variant="link" className="h-auto p-0 underline" onClick={player.onViewerSetting}>
										{t('find.change')}
									</Button>
								</p>
							</div>
							<div className="flex flex-col gap-2">
								{/* Wraps, as some languages need more room than one row has. */}
								<div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
									<div role="group" aria-label={t('find.group')} className="flex gap-2">
										{groupings.map((option) => (
											<Button
												key={option.value}
												type="button"
												size="sm"
												className="flex-1 sm:flex-none"
												variant={player.findGrouping === option.value ? 'default' : 'outline'}
												aria-pressed={player.findGrouping === option.value}
												onClick={() => player.onFindGrouping(option.value)}
											>
												{t(option.labelKey)}
											</Button>
										))}
									</div>
									<LanguageMenu player={player} />
									<Select value={player.findSort} onValueChange={(value) => player.onFindSort(STREAM_SORTS.find((sort) => sort === value) ?? 'viewers')}>
										<SelectTrigger id="sortSelect" aria-label={t('find.sort')} className="w-full shrink-0 sm:ml-auto sm:w-fit">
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
								<RefreshButton player={player} />
							</div>
							<StreamLists player={player} />
						</>
					) : (
						<div className="flex flex-col items-center gap-3 text-center">
							<p>{t('find.connectPrompt')}</p>
							<Button id="findConnectButton" type="button" onClick={player.onConnectToFind}>
								{t('common.connect')} <TwitchGlyph data-icon="inline-end" />
							</Button>
						</div>
					)}
				</div>
			</DialogContent>
		</Dialog>
	)
}
