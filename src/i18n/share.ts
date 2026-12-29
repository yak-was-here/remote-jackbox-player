import { isLocale, type Locale } from './locales'

/** A shared link names its card's language in the address (`?lang=de`), because crawlers ask for none. */
export function shareLocale(value: unknown): Locale | undefined {
	return isLocale(value) ? value : undefined
}

/**
 * The address a search engine is told to index, and the one a preview card is clicked through to.
 * Both keep the language, or a site would read the English page instead. Only the card keeps the stream.
 */
export function shareAddresses(origin: string, lang: Locale | undefined, streamURL: unknown): { canonical: string; card: string } {
	const query = new URLSearchParams()
	if (typeof streamURL === 'string' && streamURL !== '') query.set('streamURL', streamURL)
	if (lang) query.set('lang', lang)
	const card = query.toString()
	return {
		canonical: lang ? `${origin}/?lang=${lang}` : origin,
		card: card ? `${origin}/?${card}` : origin,
	}
}

/** The codes Open Graph wants. */
export const OG_LOCALES: Record<Locale, string> = { en: 'en_US', es: 'es_ES', fr: 'fr_FR', de: 'de_DE', it: 'it_IT', ru: 'ru_RU' }

/** Languages with a share picture of their own in public/. Any other shows the English one. */
export const SHARE_PICTURES: Partial<Record<Locale, string>> = {
	es: '/share-es.png',
	fr: '/share-fr.png',
	de: '/share-de.png',
	it: '/share-it.png',
	ru: '/share-ru.png',
}

export function sharePicture(locale: Locale): string {
	return SHARE_PICTURES[locale] ?? '/share.png'
}
