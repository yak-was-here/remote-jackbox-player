import { useState } from 'react'

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useI18n } from '@/i18n/provider'
import { GAME_SITES, type GameSite } from '@/lib/stream-url'

import type { PlayerController } from './use-player'

/** Its own component so each time the question comes up it starts on jackbox.fun. */
function Choices({ player }: { player: PlayerController }) {
	const { t } = useI18n()
	const [picked, setPicked] = useState<GameSite>('fun')

	return (
		<>
			<fieldset className="flex flex-col gap-1" aria-label={t('gameSite.title')}>
				{GAME_SITES.map((site) => (
					<label key={site} htmlFor={`gameSite-${site}`} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 font-medium has-checked:border-primary">
						<input id={`gameSite-${site}`} type="radio" name="gameSite" className="size-4 accent-primary" checked={picked === site} onChange={() => setPicked(site)} />
						{t(`gameSite.${site}`)}
					</label>
				))}
			</fieldset>
			<p className="text-muted-foreground">{t('gameSite.later')}</p>
			<AlertDialogFooter>
				<AlertDialogAction onClick={() => player.onGameSite(picked)}>{t('gameSite.continue')}</AlertDialogAction>
			</AlertDialogFooter>
		</>
	)
}

/** Asked once, in Russian only. It takes an answer: there is no closing it without one. */
export function GameSiteDialog({ player }: { player: PlayerController }) {
	const { t } = useI18n()

	return (
		<AlertDialog open={player.gameSiteQuestion}>
			<AlertDialogContent id="gameSite" onEscapeKeyDown={(event) => event.preventDefault()}>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('gameSite.title')}</AlertDialogTitle>
					<AlertDialogDescription>{t('gameSite.body')}</AlertDialogDescription>
				</AlertDialogHeader>
				<Choices player={player} />
			</AlertDialogContent>
		</AlertDialog>
	)
}
