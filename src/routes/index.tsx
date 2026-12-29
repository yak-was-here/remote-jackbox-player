import { createFileRoute } from '@tanstack/react-router'

import { Player } from '@/components/player/player'
import { usePlayer, type PlayerSearch } from '@/components/player/use-player'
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
	return <Player player={player} />
}
