import { describe, expect, it } from 'vitest'

import { MESSAGES, type MessageKey, type Messages } from './messages'
import { translate } from './translate'

describe('translate', () => {
	it('fills placeholders, and leaves an unknown one as written', () => {
		expect(translate('en', MESSAGES.en, 'find.pageRange', { start: 1, end: 2, total: 5 })).toBe('1-2 of 5')
		expect(translate('en', MESSAGES.en, 'find.pageRange', { start: 1 })).toBe('1-{end} of {total}')
	})

	it('writes numbers the way the language does, and strings as they are', () => {
		expect(translate('en', MESSAGES.en, 'find.viewers', { count: 1200 })).toBe('1,200 viewers')
		expect(translate('de', MESSAGES.de, 'find.viewers', { count: 1200 })).toBe('1.200 Zuschauer')
		expect(translate('de', MESSAGES.de, 'twitchError.failed', { status: '1200' })).toContain('(1200)')
	})

	it('picks the plural form for the count', () => {
		const viewers = (count: number) => translate('en', MESSAGES.en, 'find.viewers', { count })
		expect([viewers(0), viewers(1), viewers(2)]).toEqual(['No viewers', '1 viewer', '2 viewers'])
		expect(translate('fr', MESSAGES.fr, 'find.viewers', { count: 1 })).toBe('1 spectateur')
		expect(translate('fr', MESSAGES.fr, 'find.viewers', { count: 2 })).toBe('2 spectateurs')
	})

	it('falls back to English, then to the key', () => {
		expect(translate('de', {} as Messages, 'common.close')).toBe('Close')
		expect(translate('de', {} as Messages, 'no.such.key' as MessageKey)).toBe('no.such.key')
	})
})
