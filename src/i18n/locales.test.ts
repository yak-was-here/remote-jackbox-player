import { describe, expect, it } from 'vitest'

import { localeFromRequest, matchLocale, parseAcceptLanguage } from './locales'

describe('parseAcceptLanguage', () => {
	it('lists the tags, highest q first, keeping the order of equals', () => {
		expect(parseAcceptLanguage('en;q=0.5, fr-CH, de;q=0.9, it')).toEqual(['fr-CH', 'it', 'de', 'en'])
	})

	it('drops the wildcard, q=0 and anything malformed', () => {
		expect(parseAcceptLanguage('*;q=0.1, de;q=0, es;q=nope, fr;q=, en_US, ;;, it;q=0.2')).toEqual(['it'])
	})

	it('gives nothing for no header', () => {
		expect(parseAcceptLanguage('')).toEqual([])
		expect(parseAcceptLanguage(undefined)).toEqual([])
		expect(parseAcceptLanguage(null)).toEqual([])
	})
})

describe('matchLocale', () => {
	it.each([
		[['de-AT'], 'de'],
		[['FR-ca'], 'fr'],
		[['pt-BR'], 'en'],
		[['pt-BR', 'fr'], 'fr'],
		[[], 'en'],
	])('reads %j as %s', (tags, locale) => {
		expect(matchLocale(tags)).toBe(locale)
	})
})

describe('localeFromRequest', () => {
	it('prefers a valid cookie to the header', () => {
		expect(localeFromRequest('it', 'de')).toBe('it')
	})

	it('ignores a cookie that names no language', () => {
		expect(localeFromRequest('xx', 'de-DE,de;q=0.9')).toBe('de')
		expect(localeFromRequest(undefined, undefined)).toBe('en')
	})
})
