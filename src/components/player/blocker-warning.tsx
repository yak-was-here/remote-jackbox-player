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

export function BlockerWarning({ player }: { player: PlayerController }) {
	// Brave puts its blocker behind the lion icon, which is easier to find when named.
	const brave = typeof navigator !== 'undefined' && 'brave' in navigator

	return (
		<AlertDialog open={player.blockerPrompt} onOpenChange={player.onBlockerPrompt}>
			<AlertDialogContent id="blockerWarning">
				<AlertDialogHeader>
					<AlertDialogTitle>Chat and follow may not work</AlertDialogTitle>
					<AlertDialogDescription>
						{brave ? 'Brave Shields is on' : 'An ad or tracker blocker is on'}, so you may not be able to chat or follow channels from the stream.{' '}
						{brave ? 'Tap the lion icon by the address bar and turn Shields off for this site.' : 'Turn it off for this site, then reload the page.'}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel variant="ghost" onClick={player.onNeverWarnOfBlocker}>
						Don't show again
					</AlertDialogCancel>
					<AlertDialogAction onClick={() => player.onBlockerPrompt(false)}>OK</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
