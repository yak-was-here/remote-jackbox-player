import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { Player } from '@/components/player/player'
import { usePlayer, type PlayerSearch } from '@/components/player/use-player'
import type { Locale } from '@/i18n/locales'
import { useI18n } from '@/i18n/provider'
import { shareLocale } from '@/i18n/share'

export const Route = createFileRoute('/')({
	validateSearch: (search: Record<string, unknown>): PlayerSearch => {
		const result: PlayerSearch = {}
		if (typeof search.streamURL === 'string' && search.streamURL !== '') result.streamURL = search.streamURL
		const lang = shareLocale(search.lang)
		if (lang) result.lang = lang
		return result
	},
	component: PlayerRoute,
})

function PlayerRoute() {
	const search = Route.useSearch()
	const player = usePlayer(search)
	useAddressLanguage(search.lang)
	return <Player player={player} />
}

/** Keeps the app's language in the address, for the card a copied link makes. The app never reads it back. */
function useAddressLanguage(named: Locale | undefined) {
	const { locale } = useI18n()
	const navigate = useNavigate()

	useEffect(() => {
		if (named === locale) return
		// Replaces the history entry, starting from whatever the address holds by now, so nothing reloads and Back is unchanged.
		void navigate({ to: '/', search: (previous) => ({ ...previous, lang: locale }), replace: true, resetScroll: false, hash: true })
	}, [named, locale, navigate])
}
