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

import type { PlayerController } from './use-player'

export function BraveNotice({ player }: { player: PlayerController }) {
	return (
		<AlertDialog
			open={player.braveNotice}
			onOpenChange={(open) => {
				if (!open) player.onCloseBraveNotice(false)
			}}
		>
			<AlertDialogContent id="braveNotice">
				<AlertDialogHeader>
					<AlertDialogTitle>Chat and follow may not work in Brave</AlertDialogTitle>
					<AlertDialogDescription>Brave Shields can keep your Twitch sign-in out of this page. How to play shows how to fix it.</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel variant="ghost" onClick={() => player.onCloseBraveNotice(true)}>
						Show me how
					</AlertDialogCancel>
					<AlertDialogAction onClick={() => player.onCloseBraveNotice(false)}>OK</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
