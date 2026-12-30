import type { Locale } from '../locales'
import { de } from './de'
import { en, type Messages } from './en'
import { es } from './es'
import { fr } from './fr'
import { it } from './it'
import { ru } from './ru'

export type { MessageKey, Messages } from './en'

export const MESSAGES = { en, es, fr, de, it, ru } satisfies Record<Locale, Messages>
