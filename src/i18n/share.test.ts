import { existsSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { LOCALES } from './locales'
import { shareLocale, sharePicture } from './share'

describe('shared links', () => {
	it('take a language the app has from the address, and nothing else', () => {
		expect(shareLocale('de')).toBe('de')
		for (const value of ['pt', 'DE', '', 5, undefined]) expect(shareLocale(value), String(value)).toBeUndefined()
	})

	it('have a picture for every language', () => {
		for (const locale of LOCALES) expect(existsSync(`public${sharePicture(locale)}`), locale).toBe(true)
	})
})
