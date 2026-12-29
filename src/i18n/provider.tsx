import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from 'react'

import { browserLocalStorage, readLanguage, writeLanguage } from '../lib/storage'
import { DEFAULT_LOCALE, LANGUAGE_COOKIE, matchLocale, type Locale } from './locales'
import { MESSAGES, type MessageKey } from './messages'
import { translate, type TArgs, type Vars } from './translate'

/** A language picked in Settings, or whatever the device asks for. */
export type LanguagePreference = Locale | 'device'

interface I18n {
	locale: Locale
	preference: LanguagePreference
	setPreference(next: LanguagePreference): void
	t<K extends MessageKey>(key: K, ...args: TArgs<K>): string
	/** A message with <tag>text</tag> parts, each rendered by its function. Tags do not nest. */
	rich(key: MessageKey, tags: Record<string, (text: string) => ReactNode>, vars?: Vars): ReactNode
}

function richText(message: string, tags: Record<string, (text: string) => ReactNode>): ReactNode {
	// Splitting on a pattern with two groups gives: text, tag name, tag text, text, and so on.
	const parts = message.split(/<(\w+)>(.*?)<\/\1>/g)
	return parts.map((part, index) => {
		if (index % 3 === 1) return null
		const render = index % 3 === 2 ? tags[parts[index - 1]] : undefined
		return <Fragment key={index}>{render ? render(part) : part}</Fragment>
	})
}

function createI18n(locale: Locale, preference: LanguagePreference, setPreference: I18n['setPreference']): I18n {
	return {
		locale,
		preference,
		setPreference,
		t: (key, ...[vars]) => translate(locale, MESSAGES[locale], key, vars),
		rich: (key, tags, vars) => richText(translate(locale, MESSAGES[locale], key, vars), tags),
	}
}

// English with nothing to change, so a component or hook rendered on its own still works.
const I18nContext = createContext<I18n>(createI18n(DEFAULT_LOCALE, 'device', () => {}))

export function useI18n(): I18n {
	return useContext(I18nContext)
}

/** `initialLocale` is the language the server rendered, so the first render here matches it. */
export function I18nProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
	const [locale, setLocale] = useState(initialLocale)
	// Only Settings shows this, and it is closed until well after the first render.
	const [preference, setPreferenceState] = useState<LanguagePreference>('device')

	// The server went by the cookie or the request. They differ only if the cookie was lost, or the browser
	// sends the server fewer languages than it knows.
	useEffect(() => {
		const store = browserLocalStorage()
		const stored = store ? readLanguage(store) : null
		if (stored) setPreferenceState(stored)
		setLocale(stored ?? matchLocale(navigator.languages))
	}, [])

	useEffect(() => {
		document.documentElement.lang = locale
		// Read by the server, so the next load is rendered in this language. 400 days is the longest a browser keeps one.
		const secure = location.protocol === 'https:' ? '; Secure' : ''
		document.cookie = `${LANGUAGE_COOKIE}=${locale}; Path=/; Max-Age=34560000; SameSite=Lax${secure}`
	}, [locale])

	function setPreference(next: LanguagePreference) {
		const store = browserLocalStorage()
		if (store) writeLanguage(store, next === 'device' ? null : next)
		setPreferenceState(next)
		setLocale(next === 'device' ? matchLocale(navigator.languages) : next)
	}

	return <I18nContext.Provider value={createI18n(locale, preference, setPreference)}>{children}</I18nContext.Provider>
}
