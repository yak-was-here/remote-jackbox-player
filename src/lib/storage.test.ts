import { describe, expect, it } from 'vitest'

import { memoryStore } from './memory-store'
import {
	STORAGE_KEYS,
	clearToken,
	isTokenExpired,
	readToken,
	readHandedness,
	readIncludeNaughty,
	readPreferSmall,
	readSplitRatio,
	readView,
	writeHandedness,
	writeIncludeNaughty,
	writePreferSmall,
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

	it('prefers small streams and right-handed controls until changed', () => {
		const store = memoryStore()
		expect(readPreferSmall(store)).toBe(true)
		expect(readHandedness(store)).toBe('right')

		writePreferSmall(store, false)
		writeHandedness(store, 'left')
		expect(readPreferSmall(store)).toBe(false)
		expect(readHandedness(store)).toBe('left')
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
