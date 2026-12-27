import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { ViewId } from '@/lib/storage'
import { cn } from '@/lib/utils'
import { layoutForView } from '@/lib/views'

import { Hint } from './hint'
import type { PlayerController } from './use-player'

function controlPlace(kind: 'stream' | 'game', view: ViewId): string {
	if (view === 'split') {
		return kind === 'stream'
			? 'right-0 top-[33%] md:top-[45%] md:right-1/2'
			: 'right-0 top-[72.5%] md:top-[45%]'
	}
	if (view === 'default') {
		return kind === 'stream' ? 'right-0 top-[45%] lg:right-1/2' : 'right-0 top-[45%]'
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
				controlPlace(kind, player.view),
				behindSwap || offPage ? 'hidden' : hiddenUntilLarge ? 'hidden lg:flex' : 'flex',
			)}
			role="menubar"
			onMouseEnter={player.stopPeek}
		>
			<div className={cn('swapViewButtonWrapper flex flex-row justify-end', swapClass)}>
				<Hint label={swapLabel} revealed={reveal && swapShown && !offPage} side="left">
					<Button
						type="button"
						variant="control"
						size="control"
						className="swapViewButton player-control rounded-none rounded-tl"
						aria-label={paged ? swapLabel : 'Swap views'}
						onClick={player.onSwapPanes}
					>
						<SwapIcon />
					</Button>
				</Hint>
			</div>
			<div className="flex flex-row justify-end">
				<Hint label={kind === 'stream' ? 'Reload Stream' : 'Reload Game'} revealed={reveal && !offPage} side="left">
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
