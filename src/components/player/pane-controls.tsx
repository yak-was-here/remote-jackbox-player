import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { ViewId } from '@/lib/storage'
import { cn } from '@/lib/utils'
import { layoutForView } from '@/lib/views'

import { Hint } from './hint'
import type { PlayerController } from './use-player'

function controlPlace(kind: 'stream' | 'game', view: ViewId, onLeft: boolean): string {
	if (view === 'split') {
		if (kind === 'stream') return onLeft ? 'left-0 top-[33%] landscape:top-[45%]' : 'right-0 top-[33%] landscape:top-[45%] landscape:right-1/2'
		return onLeft ? 'left-0 top-[72.5%] landscape:top-[45%] landscape:left-1/2' : 'right-0 top-[72.5%] landscape:top-[45%]'
	}
	return onLeft ? 'left-0 top-[45%]' : 'right-0 top-[45%]'
}

export function PaneControls({
	player,
	kind,
}: {
	player: PlayerController
	kind: 'stream' | 'game'
}) {
	const layout = layoutForView(player.view, player.streamInFront)
	const onLeft = player.handedness === 'left'
	const tooltipSide = onLeft ? 'right' : 'left'
	const row = cn('flex flex-row', onLeft ? 'justify-start' : 'justify-end')
	const swapClass = layout.swapVisibility === 'never' ? 'hidden' : ''
	const reloadRound = layout.swapVisibility === 'always' ? (onLeft ? 'rounded-br' : 'rounded-bl') : onLeft ? 'rounded-r' : 'rounded-l'
	const swapShown = layout.swapVisibility === 'always'
	const reveal = player.hintsOpen
	const behindSwap = player.view === 'swap' && (kind === 'stream' ? !player.streamInFront : player.streamInFront)
	// Scroll and swipe views show one pane at a time, so only its controls, and the swap button moves to the other.
	const paged = player.view === 'scroll' || player.view === 'swipe'
	const offPage = paged && player.shownPane !== kind
	const swapLabel = !paged ? 'Swap Views' : kind === 'stream' ? 'Show Game' : 'Show Stream'
	// Always points at the other pane: below in scroll view, otherwise the game is to the right of the stream.
	const SwapIcon =
		player.view === 'scroll' ? (kind === 'stream' ? ArrowDown : ArrowUp) : kind === 'stream' ? ArrowRight : ArrowLeft

	return (
		<div
			id={kind === 'stream' ? 'streamControls' : 'gameControls'}
			className={cn(
				'pane-controls controls pointer-events-auto absolute z-50 w-10 flex-col text-2xl',
				controlPlace(kind, player.view, onLeft),
				behindSwap || offPage ? 'hidden' : 'flex',
			)}
			role="menubar"
			onMouseEnter={player.stopPeek}
		>
			<div className={cn('swapViewButtonWrapper', row, swapClass)}>
				<Hint label={swapLabel} revealed={reveal && swapShown && !offPage && !behindSwap} side={tooltipSide}>
					<Button
						type="button"
						variant="control"
						size="control"
						className={cn('swapViewButton player-control rounded-none', onLeft ? 'rounded-tr' : 'rounded-tl')}
						aria-label={paged ? swapLabel : 'Swap views'}
						onClick={player.onSwapPanes}
					>
						<SwapIcon />
					</Button>
				</Hint>
			</div>
			<div className={row}>
				<Hint label={kind === 'stream' ? 'Reload Stream' : 'Reload Game'} revealed={reveal && !offPage && !behindSwap} side={tooltipSide}>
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
