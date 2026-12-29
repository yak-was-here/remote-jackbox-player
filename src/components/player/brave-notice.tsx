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
import { useRef } from 'react'

import type { PlayerController } from './use-player'

export function BraveNotice({ player }: { player: PlayerController }) {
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
					<AlertDialogTitle>Twitch sign-in can't finish in the Brave browser</AlertDialogTitle>
					<AlertDialogDescription>
						Following or chatting in the stream may ask you to log in again and again, even after you do. The Brave browser's Shields stop the sign-in from completing, so you can't follow or chat until that is fixed.
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel variant="ghost" onClick={() => player.onCloseBraveNotice(false)}>
						Ignore
					</AlertDialogCancel>
					<AlertDialogAction ref={fixRef} onClick={() => player.onCloseBraveNotice(true)}>Fix it</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
