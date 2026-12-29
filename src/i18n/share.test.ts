import { existsSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { LOCALES } from './locales'
import { shareAddresses, shareLocale, sharePicture } from './share'

describe('shared links', () => {
	it('take a language the app has from the address, and nothing else', () => {
		expect(shareLocale('de')).toBe('de')
		for (const value of ['pt', 'DE', '', 5, undefined]) expect(shareLocale(value), String(value)).toBeUndefined()
	})

	it('keep the stream in the card’s address and leave it out of the canonical one', () => {
		const origin = 'https://example.com'
		expect(shareAddresses(origin, 'de', 'https://twitch.tv/a')).toEqual({ canonical: `${origin}/?lang=de`, card: `${origin}/?streamURL=https%3A%2F%2Ftwitch.tv%2Fa&lang=de` })
		expect(shareAddresses(origin, undefined, 'https://twitch.tv/a')).toEqual({ canonical: origin, card: `${origin}/?streamURL=https%3A%2F%2Ftwitch.tv%2Fa` })
		for (const none of [undefined, '', 5]) expect(shareAddresses(origin, undefined, none)).toEqual({ canonical: origin, card: origin })
	})

	it('have a picture for every language', () => {
		for (const locale of LOCALES) expect(existsSync(`public${sharePicture(locale)}`), locale).toBe(true)
	})
})
