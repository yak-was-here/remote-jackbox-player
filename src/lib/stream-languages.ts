import type { Locale } from '../i18n/locales'
import type { FindLanguages } from './storage'
import type { TwitchStream } from './twitch'

/** Which languages the find dialog lists: every one, or these Twitch codes. Never an empty list. */
export type LanguageFilter = 'any' | string[]

/** The stream's language as Twitch codes it now ('zh-hk' from older data is 'zh'). */
export function streamLanguage(stream: TwitchStream): string {
	return stream.language.split('-')[0].toLowerCase() || 'other'
}

/** Until one is picked, the filter follows the app's language. */
export function effectiveLanguages(saved: FindLanguages, locale: Locale): LanguageFilter {
	return saved ?? [locale]
}

export function filterByLanguage(streams: readonly TwitchStream[], filter: LanguageFilter): TwitchStream[] {
	return filter === 'any' ? [...streams] : streams.filter((stream) => filter.includes(streamLanguage(stream)))
}

/** "Any language" and picked languages shut each other out, and unpicking the last one goes back to any. */
export function toggleLanguage(current: LanguageFilter, picked: string): LanguageFilter {
	if (picked === 'any') return 'any'
	if (current === 'any') return [picked]
	const next = current.includes(picked) ? current.filter((code) => code !== picked) : [...current, picked]
	return next.length > 0 ? next : 'any'
}

/** The languages to offer: the picked ones, and every one someone is streaming in. */
export function languageOptions(streams: readonly TwitchStream[], filter: LanguageFilter): string[] {
	return [...new Set([...(filter === 'any' ? [] : filter), ...streams.map(streamLanguage)])]
}
