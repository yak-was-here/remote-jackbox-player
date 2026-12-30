import { describe, expect, it } from 'vitest'

import { memoryStore } from './memory-store'
import {
	STORAGE_KEYS,
	clearToken,
	clearFindFilters,
	clearSettings,
	readViewerFilter,
	readLowQualityFilter,
	writeLowQualityFilter,
	writeViewerFilter,
	isTokenExpired,
	readToken,
	readFindLanguages,
	readInvertUi,
	readLanguage,
	readAskFullscreen,
	readIncludeNaughty,
	readSplitRatio,
	readGameSite,
	readView,
	writeFindLanguages,
	writeInvertUi,
	writeLanguage,
	writeAskFullscreen,
	writeIncludeNaughty,
	writeGameSite,
	writeSplitRatio,
	writeToken,
	writeView,
} from './storage'

describe('local settings', () => {
	it('keeps the original localStorage keys', () => {
		expect(STORAGE_KEYS.activeView).toBe('rjp-activeView')
		expect(STORAGE_KEYS.twitchAuthToken).toBe('rjp-twitchAuthToken')
		expect(STORAGE_KEYS.afterAuthAction).toBe('rjp-afterAuthAction')
	})

	it('restores a saved view and ignores unknown values', () => {
		const store = memoryStore({ [STORAGE_KEYS.activeView]: 'swipe' })
		expect(readView(store)).toBe('swipe')
		store.setItem(STORAGE_KEYS.activeView, 'sideways')
		expect(readView(store)).toBeNull()
	})

	it('reports no view until one is picked, including for the removed default view', () => {
		expect(readView(memoryStore())).toBeNull()
		expect(readView(memoryStore({ [STORAGE_KEYS.activeView]: 'default' }))).toBeNull()
	})

	it('leaves the controls uninverted until changed', () => {
		const store = memoryStore()
		expect(readInvertUi(store)).toBe(false)

		writeInvertUi(store, true)
		expect(readInvertUi(store)).toBe(true)
	})

	it('remembers where the split divider was left', () => {
		const store = memoryStore()
		expect(readSplitRatio(store)).toBe(0.5)
		writeSplitRatio(store, 0.3)
		expect(readSplitRatio(store)).toBe(0.3)
		store.setItem(STORAGE_KEYS.splitRatio, 'wide')
		expect(readSplitRatio(store)).toBe(0.5)
	})

	it('leaves the naughty pack off until it is turned on', () => {
		const store = memoryStore()
		expect(readIncludeNaughty(store)).toBe(false)
		writeIncludeNaughty(store, true)
		expect(readIncludeNaughty(store)).toBe(true)
	})

	it('asks for full screen until it is turned off', () => {
		const store = memoryStore()
		expect(readAskFullscreen(store)).toBe(true)
		writeAskFullscreen(store, false)
		expect(readAskFullscreen(store)).toBe(false)
	})

	it('keeps a picked language, and reads anything else as none', () => {
		const store = memoryStore()
		expect(readLanguage(store)).toBeNull()
		writeLanguage(store, 'de')
		expect(readLanguage(store)).toBe('de')
		store.setItem(STORAGE_KEYS.language, 'xx')
		expect(readLanguage(store)).toBeNull()
		writeLanguage(store, null)
		expect(store.getItem(STORAGE_KEYS.language)).toBeNull()
	})

	it('keeps the languages picked in Find', () => {
		const store = memoryStore()
		expect(readFindLanguages(store)).toBeNull()
		writeFindLanguages(store, ['de', 'fr', 'other'])
		expect(readFindLanguages(store)).toEqual(['de', 'fr', 'other'])
		writeFindLanguages(store, 'any')
		expect(readFindLanguages(store)).toBe('any')
		for (const junk of ['', 'de,<script>', 'de,', 'english']) {
			store.setItem(STORAGE_KEYS.findLanguages, junk)
			expect(readFindLanguages(store), junk).toBeNull()
		}
		writeFindLanguages(store, null)
		expect(store.getItem(STORAGE_KEYS.findLanguages)).toBeNull()
	})

	it('remembers the viewer limit, and starts under 8', () => {
		const store = memoryStore()
		expect(readViewerFilter(store)).toBe(8)
		for (const limit of [null, 4, 8] as const) {
			writeViewerFilter(store, limit)
			expect(readViewerFilter(store)).toBe(limit)
		}
		store.setItem(STORAGE_KEYS.findViewers, 'junk')
		expect(readViewerFilter(store)).toBe(8)
	})

	it('filters out low-quality channels unless turned off', () => {
		const store = memoryStore()
		expect(readLowQualityFilter(store)).toBe(true)
		writeLowQualityFilter(store, false)
		expect(readLowQualityFilter(store)).toBe(false)
		clearSettings(store)
		expect(readLowQualityFilter(store)).toBe(true)
	})

	it('resets the find filters and nothing else', () => {
		const store = memoryStore(Object.fromEntries(Object.values(STORAGE_KEYS).map((key) => [key, 'x'])))
		clearFindFilters(store)
		const cleared = Object.values(STORAGE_KEYS).filter((key) => store.getItem(key) === null)
		expect(cleared).toEqual([STORAGE_KEYS.findGrouping, STORAGE_KEYS.findSort, STORAGE_KEYS.findViewers, STORAGE_KEYS.findLanguages])
	})

	it('resets every setting and keeps the Twitch connection', () => {
		// Every key the app saves, so a setting added later has to be sorted into one list or the other.
		const store = memoryStore(Object.fromEntries(Object.values(STORAGE_KEYS).map((key) => [key, 'x'])))
		clearSettings(store)
		const kept = Object.values(STORAGE_KEYS).filter((key) => store.getItem(key) !== null)
		expect(kept).toEqual([STORAGE_KEYS.twitchDisconnected, STORAGE_KEYS.twitchAuthToken, STORAGE_KEYS.afterAuthAction, STORAGE_KEYS.tokenExpiresAt])
	})

	it('remembers which game site was picked, and knows when nobody has been asked', () => {
		const store = memoryStore()
		expect(readGameSite(store)).toBeNull()
		for (const site of ['ru', 'fun', 'tv'] as const) {
			writeGameSite(store, site)
			expect(readGameSite(store)).toBe(site)
		}
		store.setItem(STORAGE_KEYS.gameSite, 'elsewhere')
		expect(readGameSite(store)).toBeNull()
		writeGameSite(store, 'ru')
		clearSettings(store)
		expect(readGameSite(store)).toBeNull()
	})

	it('writes the view back to the same key', () => {
		const store = memoryStore()
		writeView(store, 'split')
		expect(store.getItem(STORAGE_KEYS.activeView)).toBe('split')
	})

	it('drops an expired token and keeps a token with no recorded expiry', () => {
		const expired = memoryStore({
			[STORAGE_KEYS.twitchAuthToken]: 'old-token',
			[STORAGE_KEYS.tokenExpiresAt]: '1000',
		})
		expect(isTokenExpired(1000, 1000)).toBe(true)
		expect(readToken(expired, 1000)).toBeNull()
		expect(expired.getItem(STORAGE_KEYS.twitchAuthToken)).toBeNull()

		const legacy = memoryStore({ [STORAGE_KEYS.twitchAuthToken]: 'still-here' })
		expect(readToken(legacy, 5_000)).toBe('still-here')
	})

	it('stores a fresh token beside the original key', () => {
		const store = memoryStore()
		writeToken(store, 'fresh', 50)
		expect(store.getItem(STORAGE_KEYS.twitchAuthToken)).toBe('fresh')
		expect(readToken(store, 49)).toBe('fresh')
		clearToken(store)
		expect(readToken(store)).toBeNull()
	})
})
