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

import type { PlayerController } from './use-player'

/** Its own component so each time the question comes up it starts on jackbox.fun. */
function Choices({ player }: { player: PlayerController }) {
	const { t } = useI18n()
	const [unofficial, setUnofficial] = useState(true)
	const choices = [
		{ value: true, id: 'gameSiteUnofficial', label: t('gameSite.unofficial') },
		{ value: false, id: 'gameSiteOfficial', label: t('gameSite.official') },
	]

	return (
		<>
			<fieldset className="flex flex-col gap-1" aria-label={t('gameSite.title')}>
				{choices.map((choice) => (
					<label key={choice.id} htmlFor={choice.id} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 font-medium has-checked:border-primary">
						<input id={choice.id} type="radio" name="gameSite" className="size-4 accent-primary" checked={unofficial === choice.value} onChange={() => setUnofficial(choice.value)} />
						{choice.label}
					</label>
				))}
			</fieldset>
			<p className="text-muted-foreground">{t('gameSite.later')}</p>
			<AlertDialogFooter>
				<AlertDialogAction onClick={() => player.onUseJackboxFun(unofficial)}>{t('gameSite.continue')}</AlertDialogAction>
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
