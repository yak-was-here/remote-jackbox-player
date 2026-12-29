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

import type { PlayerController } from './use-player'

export function BraveNotice({ player }: { player: PlayerController }) {
	const { t } = useI18n()

	return (
		<AlertDialog
			open={player.braveNotice}
			onOpenChange={(open) => {
				if (!open) player.onCloseBraveNotice(false)
			}}
		>
			<AlertDialogContent id="braveNotice">
				<AlertDialogHeader>
					<AlertDialogTitle>{t('brave.title')}</AlertDialogTitle>
					<AlertDialogDescription>{t('brave.body')}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel variant="ghost" onClick={() => player.onCloseBraveNotice(true)}>
						{t('brave.showMe')}
					</AlertDialogCancel>
					<AlertDialogAction onClick={() => player.onCloseBraveNotice(false)}>{t('common.ok')}</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
