import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'
import { layoutForView } from '@/lib/views'

import { Hint } from './hint'
import type { PlayerController } from './use-player'

export function PaneControls({
	player,
	kind,
}: {
	player: PlayerController
	kind: 'stream' | 'game'
}) {
	const { t } = useI18n()
	const layout = layoutForView(player.view, player.streamInFront)
	const onLeft = !player.invertUi
	const tooltipSide = onLeft ? 'right' : 'left'
	const behindSwap = player.view === 'swap' && (kind === 'stream' ? !player.streamInFront : player.streamInFront)
	// Scroll and swipe views show one pane at a time, so only its controls.
	const paged = player.view === 'scroll' || player.view === 'swipe'
	const offPage = paged && player.shownPane !== kind
	const swapLabel = t(kind === 'stream' ? 'pane.showGame' : 'pane.showStream')
	// Always points at the other pane: below in scroll view, otherwise the game is to the right of the stream.
	const SwapIcon =
		player.view === 'scroll' ? (kind === 'stream' ? ArrowDown : ArrowUp) : kind === 'stream' ? ArrowRight : ArrowLeft

	// Split view shows both panes, so there is nothing to swap.
	if (layout.swapVisibility === 'never') return null

	return (
		<div
			id={kind === 'stream' ? 'streamControls' : 'gameControls'}
			className={cn(
				'pane-controls controls pointer-events-auto absolute top-[45%] z-50 w-10 flex-col text-2xl',
				onLeft ? 'left-0' : 'right-0',
				behindSwap || offPage ? 'hidden' : 'flex',
			)}
			role="menubar"
			onMouseEnter={player.stopPeek}
		>
			<Hint label={swapLabel} revealed={player.hintsOpen && !offPage && !behindSwap} side={tooltipSide}>
				<Button
					type="button"
					variant="control"
					size="control"
					// A shadow would spill onto the stream's video, which counts as covering it. It sits on dark there anyway.
					className={cn('swapViewButton player-control rounded-none', kind === 'stream' && 'shadow-none', onLeft ? 'rounded-r' : 'rounded-l')}
					aria-label={swapLabel}
					onClick={player.onSwapPanes}
				>
					<SwapIcon />
				</Button>
			</Hint>
		</div>
	)
}
