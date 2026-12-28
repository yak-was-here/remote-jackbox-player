import { ArrowUpDown, CircleHelp, Columns2, Menu, MoveHorizontal, RotateCw, Settings, Shuffle, X, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { ViewId } from '@/lib/storage'
import { cn } from '@/lib/utils'

import { Hint } from './hint'
import type { PlayerController } from './use-player'

const items: Array<{ id: string; label: string; view: ViewId | 'howto' | 'settings'; icon: LucideIcon }> = [
	{ id: 'howToButton', label: 'How-To', view: 'howto', icon: CircleHelp },
	{ id: 'setupSwapViewButton', label: 'Swap View', view: 'swap', icon: Shuffle },
	{ id: 'setupSplitViewButton', label: 'Split View', view: 'split', icon: Columns2 },
	{ id: 'setupScrollViewButton', label: 'Scroll View', view: 'scroll', icon: ArrowUpDown },
	{ id: 'setupSwipeViewButton', label: 'Swipe View', view: 'swipe', icon: MoveHorizontal },
	{ id: 'settingsButton', label: 'Settings', view: 'settings', icon: Settings },
]

export function ViewMenu({ player }: { player: PlayerController }) {
	// Only one pane shows outside split view, so only it can be reloaded.
	const front = player.view === 'swap' ? (player.streamInFront ? 'stream' : 'game') : player.shownPane
	const reloads = (['stream', 'game'] as const).filter((pane) => player.view === 'split' || pane === front)
	// The menu sits on the side away from the thumb that uses the pane buttons.
	const onRight = player.handedness === 'left'

	return (
		<div
			id="menu"
			className={cn('pointer-events-none absolute bottom-0 z-50 overflow-hidden text-2xl portrait:mb-36 landscape:mb-4 [@media(max-height:440px)]:mb-1', onRight ? 'right-0' : 'left-0')}
			onMouseEnter={player.stopPeek}
		>
			<div id="menuItems" className={cn('flex flex-col overflow-hidden transition-all', player.menuOpen ? 'h-auto' : 'invisible h-0')}>
				{items.map((item, index) => {
					const Icon = item.icon
					const pressed = player.view === item.view
					return (
						<div key={item.id} className="menuItem flex flex-row">
							<Hint label={item.label} revealed={player.hintsOpen && player.menuOpen} side={onRight ? 'left' : 'right'}>
								<Button
									id={item.id}
									type="button"
									variant="control"
									size="control"
									aria-pressed={pressed}
									aria-label={item.label}
									className={cn(
										'player-control pointer-events-auto rounded-none [@media(max-height:440px)]:h-8',
										index === 0 && (onRight ? 'rounded-tl' : 'rounded-tr'),
									)}
									onClick={() => {
										if (item.view === 'howto') player.onHowTo()
										else if (item.view === 'settings') player.onSettings()
										else player.onSelectView(item.view)
									}}
								>
									<Icon />
								</Button>
							</Hint>
						</div>
					)
				})}
				{reloads.map((pane) => {
					const label = pane === 'stream' ? 'Reload Stream' : 'Reload Game'
					return (
						<div key={pane} className="menuItem flex flex-row">
							<Hint label={label} revealed={player.hintsOpen} side={onRight ? 'left' : 'right'}>
								<Button
									id={pane === 'stream' ? 'reloadStreamButton' : 'reloadGameButton'}
									type="button"
									variant="control"
									size="control"
									aria-label={label}
									className="player-control pointer-events-auto rounded-none [@media(max-height:440px)]:h-8"
									onClick={pane === 'stream' ? player.onReloadStream : player.onReloadGame}
								>
									<RotateCw />
								</Button>
							</Hint>
						</div>
					)
				})}
			</div>
			<Button
				id="menuButton"
				type="button"
				variant="control"
				size="control"
				title={player.menuOpen ? 'Close menu' : 'Open menu'}
				aria-label={player.menuOpen ? 'Close menu' : 'Open menu'}
				aria-expanded={player.menuOpen}
				aria-controls="menuItems"
				className={cn(
					'player-control pointer-events-auto rounded-none [@media(max-height:440px)]:h-8 aria-expanded:bg-accent aria-expanded:text-accent-foreground aria-expanded:shadow-inner',
					onRight ? (player.menuOpen ? 'rounded-bl' : 'rounded-l') : player.menuOpen ? 'rounded-br' : 'rounded-r',
				)}
				onClick={player.onMenu}
			>
				{player.menuOpen ? <X /> : <Menu />}
			</Button>
		</div>
	)
}
