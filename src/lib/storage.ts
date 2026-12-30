import { isLocale, type Locale } from '../i18n/locales'
import { DEFAULT_SPLIT } from './split'
import { GAME_SITES, type GameSite } from './stream-url'
import type { ViewerFilter } from './twitch'

export const STORAGE_KEYS = {
	activeView: 'rjp-activeView',
	invertUi: 'rjp-invertUI',
	splitRatio: 'rjp-splitRatio',
	chatWidth: 'rjp-chatWidth',
	chatHeight: 'rjp-chatHeight',
	includeNaughty: 'rjp-includeNaughtyPack',
	askFullscreen: 'rjp-askFullscreen',
	findGrouping: 'rjp-findGrouping',
	findSort: 'rjp-findSort',
	findViewers: 'rjp-findViewers',
	lowQualityFilter: 'rjp-lowQualityFilter',
	braveNotice: 'rjp-braveNotice',
	// The cookie with this name holds what the page last showed. This holds only a language someone picked.
	language: 'rjp-language',
	findLanguages: 'rjp-findLanguages',
	gameSite: 'rjp-gameSite',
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

/** On unless it has been turned off: Find leaves out low-quality channels. */
export function readLowQualityFilter(store: KeyValueStore): boolean {
	return store.getItem(STORAGE_KEYS.lowQualityFilter) !== 'false'
}

export function writeLowQualityFilter(store: KeyValueStore, on: boolean): void {
	store.setItem(STORAGE_KEYS.lowQualityFilter, String(on))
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

/** How the find dialog lists streams: by game unless All was picked. */
export function readFindGrouping(store: KeyValueStore): StreamGrouping {
	return store.getItem(STORAGE_KEYS.findGrouping) === 'all' ? 'all' : 'game'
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

/** The find dialog's limit on viewers: under 8 unless another was picked, and null for any count. */
export function readViewerFilter(store: KeyValueStore): ViewerFilter {
	const value = store.getItem(STORAGE_KEYS.findViewers)
	return value === 'null' ? null : value === '4' ? 4 : 8
}

export function writeViewerFilter(store: KeyValueStore, limit: ViewerFilter): void {
	store.setItem(STORAGE_KEYS.findViewers, String(limit))
}

/** Puts the find dialog's filters, order and grouping back to their defaults. */
export function clearFindFilters(store: KeyValueStore): void {
	const { findViewers, findLanguages, findSort, findGrouping } = STORAGE_KEYS
	for (const key of [findViewers, findLanguages, findSort, findGrouping]) store.removeItem(key)
}

/** Shown until it has been closed once. */
export function readBraveNotice(store: KeyValueStore): boolean {
	return store.getItem(STORAGE_KEYS.braveNotice) !== 'false'
}

export function writeBraveNotice(store: KeyValueStore, show: boolean): void {
	store.setItem(STORAGE_KEYS.braveNotice, String(show))
}

/** The language picked in Settings, or null to follow the device. */
export function readLanguage(store: KeyValueStore): Locale | null {
	const value = store.getItem(STORAGE_KEYS.language)
	return isLocale(value) ? value : null
}

export function writeLanguage(store: KeyValueStore, locale: Locale | null): void {
	if (locale === null) store.removeItem(STORAGE_KEYS.language)
	else store.setItem(STORAGE_KEYS.language, locale)
}

/** The find dialog's languages: null follows the app's language, 'any' is every one, and otherwise Twitch codes. */
export type FindLanguages = null | 'any' | string[]

export function readFindLanguages(store: KeyValueStore): FindLanguages {
	const value = store.getItem(STORAGE_KEYS.findLanguages)
	if (value === null) return null
	if (value === 'any') return 'any'
	const codes = value.split(',')
	return codes.every((code) => /^([a-z]{2,3}|other)$/.test(code)) ? codes : null
}

export function writeFindLanguages(store: KeyValueStore, value: FindLanguages): void {
	if (value === null) store.removeItem(STORAGE_KEYS.findLanguages)
	else store.setItem(STORAGE_KEYS.findLanguages, value === 'any' ? value : value.join(','))
}

/** The site picked for Russian games, or null if the person has not been asked. */
export function readGameSite(store: KeyValueStore): GameSite | null {
	const value = store.getItem(STORAGE_KEYS.gameSite)
	return GAME_SITES.find((site) => site === value) ?? null
}

export function writeGameSite(store: KeyValueStore, site: GameSite): void {
	store.setItem(STORAGE_KEYS.gameSite, site)
}

/** Forgets every choice in Settings and the find dialog, so each reads as its default again. The Twitch connection is not a setting. */
export function clearSettings(store: KeyValueStore): void {
	const { activeView, invertUi, splitRatio, includeNaughty, askFullscreen, braveNotice, chatWidth, chatHeight, language, gameSite, lowQualityFilter } = STORAGE_KEYS
	clearFindFilters(store)
	for (const key of [activeView, invertUi, splitRatio, includeNaughty, askFullscreen, braveNotice, chatWidth, chatHeight, language, gameSite, lowQualityFilter]) store.removeItem(key)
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
