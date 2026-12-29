export const LOCALES = ['en', 'es', 'fr', 'de', 'it', 'ru'] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'en'

export const LANGUAGE_COOKIE = 'rjp-language'

/** Each language in its own words, so it can be found by someone who cannot read the current one. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', it: 'Italiano', ru: 'Русский' }

export function isLocale(value: unknown): value is Locale {
	return LOCALES.some((locale) => locale === value)
}

/** "fr-CH;q=0.9, en;q=0.8, *;q=0.1" -> ["fr-CH", "en"], highest q first (stable), "*" and q=0 dropped, malformed parts skipped. */
export function parseAcceptLanguage(header: string | null | undefined): string[] {
	if (!header) return []
	const found: Array<{ tag: string; q: number }> = []
	for (const part of header.split(',')) {
		const [tag, ...params] = part.split(';').map((piece) => piece.trim())
		if (!/^[a-z]{1,8}(-[a-z0-9]{1,8})*$/i.test(tag)) continue
		const weight = params.find((param) => /^q=/i.test(param))
		const q = weight === undefined ? 1 : Number(weight.slice(2) || Number.NaN)
		if (q > 0 && q <= 1) found.push({ tag, q })
	}
	return found.sort((left, right) => right.q - left.q).map((entry) => entry.tag)
}

/** The first language asked for that the app has, by its primary subtag, else English. */
export function matchLocale(tags: readonly string[]): Locale {
	for (const tag of tags) {
		const primary = tag.split('-')[0].toLowerCase()
		if (isLocale(primary)) return primary
	}
	return DEFAULT_LOCALE
}

/** The cookie says what the page last showed. Without a valid one, the browser's preferences decide. */
export function localeFromRequest(cookie: string | undefined, acceptLanguage: string | undefined): Locale {
	return isLocale(cookie) ? cookie : matchLocale(parseAcceptLanguage(acceptLanguage))
}
