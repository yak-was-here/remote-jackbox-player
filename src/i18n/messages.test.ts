import { describe, expect, it } from 'vitest'

import { LOCALES } from './locales'
import { MESSAGES, type MessageKey } from './messages'
import type { Message } from './translate'

const forms = (message: Message) => (typeof message === 'string' ? [message] : Object.values(message))

/** The {placeholders} and <tags> a message has, in any of its forms. */
function slots(message: Message): string[] {
	return [...new Set(forms(message).flatMap((form) => form.match(/\{\w+\}|<\/?\w+>/g) ?? []))].sort()
}

const keys = Object.keys(MESSAGES.en) as MessageKey[]

describe.each(LOCALES)('the %s messages', (locale) => {
	const messages = MESSAGES[locale]

	it('have the same placeholders and tags as the English ones', () => {
		for (const key of keys) expect(slots(messages[key]), key).toEqual(slots(MESSAGES.en[key]))
	})

	it('have every plural form the language has', () => {
		const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories
		for (const key of keys) {
			const message: Message = messages[key]
			if (typeof message === 'string') continue
			expect(Object.keys(message), key).toEqual(expect.arrayContaining(categories))
		}
	})

	it('leave nothing empty', () => {
		for (const key of keys) for (const form of forms(messages[key])) expect(form.trim(), key).not.toBe('')
	})
})

it('keeps the description in the words the owner chose', () => {
	expect(MESSAGES.en['howTo.summary']).toBe(
		'Easily find someone streaming Jackbox games and join in all from the same website. Get into a stream with under 8 viewers, where you are more likely to get a seat.',
	)
})
