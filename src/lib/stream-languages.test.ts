import { describe, expect, it } from 'vitest'

import { effectiveLanguages, filterByLanguage, languageOptions, streamLanguage, toggleLanguage } from './stream-languages'
import { pickRandomItem, underViewers, type TwitchStream } from './twitch'

const stream = (language: string, viewers = 1): TwitchStream => ({
	id: language,
	user_id: language,
	user_login: language,
	user_name: language,
	game_id: '493174',
	game_name: 'Jackbox Party Packs',
	type: 'live',
	title: '',
	viewer_count: viewers,
	started_at: '',
	language,
	thumbnail_url: '',
	tags: [],
	is_mature: false,
})

const streams = [stream('en', 50), stream('zh-hk'), stream('other'), stream('de', 3)]
const listed = (filter: 'any' | string[]) => filterByLanguage(streams, filter).map((item) => item.language)

describe('stream languages', () => {
	it('reads a stream’s language by its first part', () => {
		expect(streams.map(streamLanguage)).toEqual(['en', 'zh', 'other', 'de'])
		expect(streamLanguage(stream(''))).toBe('other')
	})

	it('follows the app language until a choice is made', () => {
		expect(effectiveLanguages(null, 'fr')).toEqual(['fr'])
		expect(effectiveLanguages('any', 'fr')).toBe('any')
		expect(effectiveLanguages(['de'], 'fr')).toEqual(['de'])
	})

	it('lists only the picked languages, or all of them', () => {
		expect(listed('any')).toEqual(['en', 'zh-hk', 'other', 'de'])
		expect(listed(['zh', 'other'])).toEqual(['zh-hk', 'other'])
		expect(listed(['it'])).toEqual([])
	})

	it('never has "any" and picked languages together', () => {
		expect(toggleLanguage('any', 'de')).toEqual(['de'])
		expect(toggleLanguage(['de'], 'fr')).toEqual(['de', 'fr'])
		expect(toggleLanguage(['de'], 'de')).toBe('any')
		expect(toggleLanguage(['de', 'fr'], 'de')).toEqual(['fr'])
		expect(toggleLanguage(['de', 'fr'], 'any')).toBe('any')
		expect(toggleLanguage('any', 'any')).toBe('any')
	})

	it('offers the picked languages and those being streamed in, once each', () => {
		expect(languageOptions(streams, ['it', 'en'])).toEqual(['it', 'en', 'zh', 'other', 'de'])
		expect(languageOptions(streams, 'any')).toEqual(['en', 'zh', 'other', 'de'])
	})

	it('never picks a stream the filters hide', () => {
		for (const random of [0, 0.5, 0.99]) {
			expect(pickRandomItem(underViewers(filterByLanguage(streams, ['en']), null), () => random)?.language).toBe('en')
			// The only English stream is too big for this filter, so there is nothing to pick.
			expect(pickRandomItem(underViewers(filterByLanguage(streams, ['en']), 8), () => random)).toBeNull()
		}
	})
})
