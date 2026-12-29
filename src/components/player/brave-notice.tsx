import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useI18n } from '@/i18n/provider'
import { useRef } from 'react'

import type { PlayerController } from './use-player'

export function BraveNotice({ player }: { player: PlayerController }) {
	const { t } = useI18n()
	const fixRef = useRef<HTMLButtonElement>(null)

	return (
		<AlertDialog
			open={player.braveNotice}
			onOpenChange={(open) => {
				if (!open) player.onCloseBraveNotice(false)
			}}
		>
			<AlertDialogContent
				id="braveNotice"
				// Left to itself the focus, and its ring, would sit on Ignore.
				onOpenAutoFocus={(event) => {
					event.preventDefault()
					fixRef.current?.focus()
				}}
			>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('brave.title')}</AlertDialogTitle>
					<AlertDialogDescription>{t('brave.body')}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel variant="ghost" onClick={() => player.onCloseBraveNotice(false)}>
						{t('brave.ignore')}
					</AlertDialogCancel>
					<AlertDialogAction ref={fixRef} onClick={() => player.onCloseBraveNotice(true)}>{t('brave.fix')}</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
