import { DEFAULT_SPLIT } from './split'

export const STORAGE_KEYS = {
	activeView: 'rjp-activeView',
	viewerLimit: 'rjp-viewerLimit',
	invertUi: 'rjp-invertUI',
	splitRatio: 'rjp-splitRatio',
	chatWidth: 'rjp-chatWidth',
	chatHeight: 'rjp-chatHeight',
	includeNaughty: 'rjp-includeNaughtyPack',
	askFullscreen: 'rjp-askFullscreen',
	findGrouping: 'rjp-findGrouping',
	findSort: 'rjp-findSort',
	blockerWarning: 'rjp-blockerWarning',
	twitchDisconnected: 'rjp-twitchDisconnected',
	twitchAuthToken: 'rjp-twitchAuthToken',
	afterAuthAction: 'rjp-afterAuthAction',
	tokenExpiresAt: 'rjp-twitchTokenExpiresAt',
} as const

export const SESSION_KEYS = {
	oauthState: 'rjp-oauthState',
	oauthCallback: 'rjp-oauthCallback',
} as const

export const VIEW_IDS = ['split', 'swap', 'scroll', 'swipe'] as const

export type ViewId = (typeof VIEW_IDS)[number]

export interface KeyValueStore {
	getItem(key: string): string | null
	setItem(key: string, value: string): void
	removeItem(key: string): void
}

export function isViewId(value: string | null): value is ViewId {
	return VIEW_IDS.some((view) => view === value)
}

/** The view the person picked, or null if they have not picked one. */
export function readView(store: KeyValueStore): ViewId | null {
	const value = store.getItem(STORAGE_KEYS.activeView)
	return isViewId(value) ? value : null
}

export function writeView(store: KeyValueStore, view: ViewId): void {
	store.setItem(STORAGE_KEYS.activeView, view)
}

/** The find feature prefers streams with this many viewers or fewer. Null means no preference. */
export const VIEWER_LIMITS = [4, 8, null] as const

export type ViewerLimit = (typeof VIEWER_LIMITS)[number]

export function readViewerLimit(store: KeyValueStore): ViewerLimit {
	const value = store.getItem(STORAGE_KEYS.viewerLimit)
	if (value === 'any') return null
	return value === '4' ? 4 : 8
}

export function writeViewerLimit(store: KeyValueStore, limit: ViewerLimit): void {
	store.setItem(STORAGE_KEYS.viewerLimit, limit === null ? 'any' : String(limit))
}

/** Off unless it has been turned on. Normally the menu is on the right and the pane buttons on the left. */
export function readInvertUi(store: KeyValueStore): boolean {
	return store.getItem(STORAGE_KEYS.invertUi) === 'true'
}

export function writeInvertUi(store: KeyValueStore, invert: boolean): void {
	store.setItem(STORAGE_KEYS.invertUi, String(invert))
}

/** The stream pane's share of split view. Halves until the divider is moved. */
export function readSplitRatio(store: KeyValueStore): number {
	const value = Number(store.getItem(STORAGE_KEYS.splitRatio))
	return value > 0 && value < 1 ? value : DEFAULT_SPLIT
}

export function writeSplitRatio(store: KeyValueStore, ratio: number): void {
	store.setItem(STORAGE_KEYS.splitRatio, ratio.toFixed(4))
}

/**
 * The chat's share of the room it splits with the video, kept apart for chat beside the video and
 * chat below it. Null until the divider is moved, when the style sheet decides.
 */
export function readChatShare(store: KeyValueStore, sideBySide: boolean): number | null {
	const value = Number(store.getItem(sideBySide ? STORAGE_KEYS.chatWidth : STORAGE_KEYS.chatHeight))
	return value > 0 && value < 1 ? value : null
}

export function writeChatShare(store: KeyValueStore, sideBySide: boolean, share: number | null): void {
	const key = sideBySide ? STORAGE_KEYS.chatWidth : STORAGE_KEYS.chatHeight
	if (share === null) store.removeItem(key)
	else store.setItem(key, share.toFixed(4))
}

/** Off unless it has been turned on. */
export function readIncludeNaughty(store: KeyValueStore): boolean {
	return store.getItem(STORAGE_KEYS.includeNaughty) === 'true'
}

export function writeIncludeNaughty(store: KeyValueStore, include: boolean): void {
	store.setItem(STORAGE_KEYS.includeNaughty, String(include))
}

/** On unless it has been turned off: ask on each load to play in full screen. */
export function readAskFullscreen(store: KeyValueStore): boolean {
	return store.getItem(STORAGE_KEYS.askFullscreen) !== 'false'
}

export function writeAskFullscreen(store: KeyValueStore, ask: boolean): void {
	store.setItem(STORAGE_KEYS.askFullscreen, String(ask))
}

export type StreamGrouping = 'all' | 'game'

/** The orders the find dialog can list streams in. The first is the default. */
export const STREAM_SORTS = ['viewers', 'viewers-desc', 'name', 'name-desc'] as const

export type StreamSort = (typeof STREAM_SORTS)[number]

/** How the find dialog lists streams: all together unless By game was picked. */
export function readFindGrouping(store: KeyValueStore): StreamGrouping {
	return store.getItem(STORAGE_KEYS.findGrouping) === 'game' ? 'game' : 'all'
}

export function writeFindGrouping(store: KeyValueStore, grouping: StreamGrouping): void {
	store.setItem(STORAGE_KEYS.findGrouping, grouping)
}

/** The find dialog's order: fewest viewers unless another was picked. */
export function readFindSort(store: KeyValueStore): StreamSort {
	const value = store.getItem(STORAGE_KEYS.findSort)
	return STREAM_SORTS.find((sort) => sort === value) ?? 'viewers'
}

export function writeFindSort(store: KeyValueStore, sort: StreamSort): void {
	store.setItem(STORAGE_KEYS.findSort, sort)
}

/** On unless it has been turned off: say so on load when a blocker may get in the way. */
export function readBlockerWarning(store: KeyValueStore): boolean {
	return store.getItem(STORAGE_KEYS.blockerWarning) !== 'false'
}

export function writeBlockerWarning(store: KeyValueStore, warn: boolean): void {
	store.setItem(STORAGE_KEYS.blockerWarning, String(warn))
}

/** Forgets every choice in Settings and the find dialog, so each reads as its default again. The Twitch connection is not a setting. */
export function clearSettings(store: KeyValueStore): void {
	const { activeView, viewerLimit, invertUi, splitRatio, includeNaughty, askFullscreen, findGrouping, findSort, blockerWarning, chatWidth, chatHeight } = STORAGE_KEYS
	for (const key of [activeView, viewerLimit, invertUi, splitRatio, includeNaughty, askFullscreen, findGrouping, findSort, blockerWarning, chatWidth, chatHeight]) store.removeItem(key)
}

// Twitch signs a returning person straight back in unless it is told to ask, so remember that they disconnected.
export function readDisconnected(store: KeyValueStore): boolean {
	return store.getItem(STORAGE_KEYS.twitchDisconnected) === 'true'
}

export function writeDisconnected(store: KeyValueStore, disconnected: boolean): void {
	if (disconnected) store.setItem(STORAGE_KEYS.twitchDisconnected, 'true')
	else store.removeItem(STORAGE_KEYS.twitchDisconnected)
}

export function readExpiresAt(store: KeyValueStore): number | null {
	const raw = store.getItem(STORAGE_KEYS.tokenExpiresAt)
	if (raw === null) return null
	const parsed = Number(raw)
	return Number.isFinite(parsed) ? parsed : null
}

export function isTokenExpired(expiresAt: number | null, now = Date.now()): boolean {
	return expiresAt !== null && now >= expiresAt
}

export function readToken(store: KeyValueStore, now = Date.now()): string | null {
	const token = store.getItem(STORAGE_KEYS.twitchAuthToken)
	if (token === null || token === '') return null
	if (isTokenExpired(readExpiresAt(store), now)) {
		clearToken(store)
		return null
	}
	return token
}

export function writeToken(store: KeyValueStore, token: string, expiresAt: number | null): void {
	store.setItem(STORAGE_KEYS.twitchAuthToken, token)
	if (expiresAt === null) store.removeItem(STORAGE_KEYS.tokenExpiresAt)
	else store.setItem(STORAGE_KEYS.tokenExpiresAt, String(expiresAt))
}

export function clearToken(store: KeyValueStore): void {
	store.removeItem(STORAGE_KEYS.twitchAuthToken)
	store.removeItem(STORAGE_KEYS.tokenExpiresAt)
}

export function readAfterAuthAction(store: KeyValueStore): string | null {
	return store.getItem(STORAGE_KEYS.afterAuthAction)
}

export function writeAfterAuthAction(store: KeyValueStore, action: string): void {
	store.setItem(STORAGE_KEYS.afterAuthAction, action)
}

export function clearAfterAuthAction(store: KeyValueStore): void {
	store.removeItem(STORAGE_KEYS.afterAuthAction)
}

export function browserLocalStorage(): KeyValueStore | null {
	if (typeof window === 'undefined') return null
	return window.localStorage
}

export function browserSessionStorage(): KeyValueStore | null {
	if (typeof window === 'undefined') return null
	return window.sessionStorage
}
