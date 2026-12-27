import { ArrowLeftRight, RotateCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { ViewId } from '@/lib/storage'
import { cn } from '@/lib/utils'
import { layoutForView } from '@/lib/views'

import { Hint } from './hint'
import type { PlayerController } from './use-player'

function controlPlace(kind: 'stream' | 'game', view: ViewId): string {
	if (view === 'split') {
		return kind === 'stream'
			? 'right-0 top-[22.5%] md:top-[45%] md:right-1/2'
			: 'right-0 top-[72.5%] md:top-[45%]'
	}
	if (view === 'default') {
		return kind === 'stream' ? 'right-0 top-[45%] lg:right-1/2' : 'right-0 top-[45%]'
	}
	if (view === 'scroll' || view === 'swipe') {
		return kind === 'stream' ? 'right-0 top-[45%]' : 'right-0 top-[calc(45%+2.75rem)]'
	}
	return 'right-0 top-[45%]'
}

export function PaneControls({
	player,
	kind,
}: {
	player: PlayerController
	kind: 'stream' | 'game'
}) {
	const layout = layoutForView(player.view, player.streamInFront)
	const swapClass = layout.swapVisibility === 'never' ? 'hidden' : layout.swapVisibility === 'small' ? 'lg:hidden' : ''
	const reloadRound = layout.swapVisibility === 'always' ? 'rounded-bl' : 'rounded-l'
	const paneShown = kind === 'stream' || player.view !== 'default' || player.wide
	const swapShown = layout.swapVisibility === 'always' || (layout.swapVisibility === 'small' && !player.wide)
	const reveal = player.hintsOpen && paneShown
	const behindSwap = player.view === 'swap' && (kind === 'stream' ? !player.streamInFront : player.streamInFront)
	const hiddenUntilLarge = kind === 'game' && player.view === 'default'

	return (
		<div
			id={kind === 'stream' ? 'streamControls' : 'gameControls'}
			className={cn(
				'pane-controls controls pointer-events-auto absolute z-50 w-10 flex-col text-2xl',
				controlPlace(kind, player.view),
				behindSwap ? 'hidden' : hiddenUntilLarge ? 'hidden lg:flex' : 'flex',
			)}
			role="menubar"
			onMouseEnter={player.stopPeek}
		>
			<div className={cn('swapViewButtonWrapper flex flex-row justify-end', swapClass)}>
				<Hint label="Swap Views" revealed={reveal && swapShown} side="left">
					<Button
						type="button"
						variant="control"
						size="control"
						className="swapViewButton player-control rounded-none rounded-tl"
						aria-label="Swap views"
						onClick={player.onSwapPanes}
					>
						<ArrowLeftRight />
					</Button>
				</Hint>
			</div>
			<div className="flex flex-row justify-end">
				<Hint label={kind === 'stream' ? 'Reload Stream' : 'Reload Game'} revealed={reveal} side="left">
					<Button
						id={kind === 'stream' ? 'reloadStreamButton' : 'reloadGameButton'}
						type="button"
						variant="control"
						size="control"
						className={cn('player-control rounded-none', reloadRound)}
						aria-label={kind === 'stream' ? 'Reload stream' : 'Reload game'}
						onClick={() => {
							if (kind === 'stream') player.onReloadStream()
							else player.setReloadOpen(true)
						}}
					>
						<RotateCw />
					</Button>
				</Hint>
			</div>
		</div>
	)
}
