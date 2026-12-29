import type { Locale } from './locales'
import { en, type MessageKey, type Messages } from './messages/en'

export type Plural = { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string }
export type Message = string | Plural
export type Vars = Record<string, string | number>

type PluralKey = { [K in MessageKey]: Messages[K] extends string ? never : K }[MessageKey]

/** A message with plural forms cannot be asked for without the count that picks one. */
export type TArgs<K extends MessageKey> = K extends PluralKey ? [vars: Vars & { count: number }] : [vars?: Vars]

const pluralRules = new Map<Locale, Intl.PluralRules>()
const numberFormats = new Map<Locale, Intl.NumberFormat>()

function cached<T>(cache: Map<Locale, T>, locale: Locale, make: () => T): T {
	let value = cache.get(locale)
	if (value === undefined) {
		value = make()
		cache.set(locale, value)
	}
	return value
}

function pickForm(locale: Locale, message: Plural, count: number): string {
	// "No viewers" reads better than "0 viewers", though no language here counts zero as a category of its own.
	if (count === 0 && message.zero !== undefined) return message.zero
	return message[cached(pluralRules, locale, () => new Intl.PluralRules(locale)).select(count)] ?? message.other
}

/** Fills each {name} from `vars`, writing numbers the way the language does. An unknown one stays as written. */
export function translate(locale: Locale, messages: Messages, key: MessageKey, vars?: Vars): string {
	// The type check keeps every language complete. The fallbacks are only a safety net.
	const message: Message | undefined = messages[key] ?? en[key]
	if (message === undefined) return key
	const template = typeof message === 'string' ? message : pickForm(locale, message, Number(vars?.count))
	return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
		if (!vars || !Object.hasOwn(vars, name)) return placeholder
		const value = vars[name]
		return typeof value === 'number' ? cached(numberFormats, locale, () => new Intl.NumberFormat(locale)).format(value) : value
	})
}
