import { ArrowUpDown, CircleHelp, Columns2, Menu, MoveHorizontal, Settings, Shuffle, X, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { ViewId } from '@/lib/storage'
import { cn } from '@/lib/utils'

import { Hint } from './hint'
import type { PlayerController } from './use-player'

const items: Array<{ id: string; label: string; view: ViewId | 'howto' | 'settings'; icon: LucideIcon }> = [
	{ id: 'settingsButton', label: 'Settings', view: 'settings', icon: Settings },
	{ id: 'howToButton', label: 'How-To', view: 'howto', icon: CircleHelp },
	{ id: 'setupSwapViewButton', label: 'Swap View', view: 'swap', icon: Shuffle },
	{ id: 'setupSplitViewButton', label: 'Split View', view: 'split', icon: Columns2 },
	{ id: 'setupScrollViewButton', label: 'Scroll View', view: 'scroll', icon: ArrowUpDown },
	{ id: 'setupSwipeViewButton', label: 'Swipe View', view: 'swipe', icon: MoveHorizontal },
]

export function ViewMenu({ player }: { player: PlayerController }) {
	// The menu sits on the side away from the thumb that uses the pane buttons.
	const onRight = player.handedness === 'left'

	return (
		<div
			id="menu"
			className={cn('pointer-events-none absolute bottom-0 z-50 overflow-hidden text-2xl portrait:mb-36 landscape:mb-4', onRight ? 'right-0' : 'left-0')}
			onMouseEnter={player.stopPeek}
		>
			<div id="menuItems" className={cn('flex flex-col overflow-hidden transition-all', player.menuOpen ? 'h-auto' : 'h-0')}>
				{items.map((item) => {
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
										'player-control pointer-events-auto rounded-none',
										item.view === 'settings' && (onRight ? 'rounded-tl' : 'rounded-tr'),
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
					'player-control pointer-events-auto rounded-none aria-expanded:bg-accent aria-expanded:text-accent-foreground aria-expanded:shadow-inner',
					onRight ? (player.menuOpen ? 'rounded-bl' : 'rounded-l') : player.menuOpen ? 'rounded-br' : 'rounded-r',
				)}
				onClick={player.onMenu}
			>
				{player.menuOpen ? <X /> : <Menu />}
			</Button>
		</div>
	)
}
