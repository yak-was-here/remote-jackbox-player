import { CircleHelp, LayoutPanelLeft, Maximize, Menu, Minimize, RotateCw, Search, Settings, X, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { Hint } from './hint'
import type { PlayerController } from './use-player'

interface MenuItem {
	id: string
	label: string
	icon: LucideIcon
	disabled?: boolean
	onClick: () => void
}

export function ViewMenu({ player }: { player: PlayerController }) {
	// Split view shows both panes, so its reload button asks which one.
	const reloadLabel = player.view === 'split' ? 'Reload' : player.frontPane === 'stream' ? 'Reload Stream' : 'Reload Game'
	const fullscreen: MenuItem = {
		id: 'fullscreenButton',
		label: player.fullscreen ? 'Exit full screen' : 'Full screen',
		icon: player.fullscreen ? Minimize : Maximize,
		onClick: player.onFullscreen,
	}
	// Listed top to bottom, ending next to the close button.
	const items: MenuItem[] = [
		{ id: 'howToButton', label: 'How-To', icon: CircleHelp, onClick: player.onHowTo },
		...(player.canFullscreen ? [fullscreen] : []),
		{ id: 'changeLayoutButton', label: 'Change layout', icon: LayoutPanelLeft, onClick: player.onChangeLayout },
		{ id: 'settingsButton', label: 'Settings', icon: Settings, onClick: player.onSettings },
		{ id: 'findStreamButton', label: 'Find', icon: Search, disabled: player.searching, onClick: player.onFind },
		{ id: 'reloadButton', label: reloadLabel, icon: RotateCw, onClick: player.onReload },
	]
	// The menu sits on the side away from the thumb that uses the pane buttons.
	const onRight = !player.invertUi
	// Raised clear of the game's buttons on a tall screen, but not when there is little height, as above a keyboard.
	const raised = !player.sideBySide && (player.height ?? 0) >= 520

	return (
		<div
			id="menu"
			className={cn('pointer-events-none absolute bottom-0 z-50 overflow-hidden text-2xl', raised ? 'mb-36' : 'mb-4', onRight ? 'right-0' : 'left-0')}
			onMouseEnter={player.stopPeek}
		>
			<div id="menuItems" className={cn('flex flex-col overflow-hidden transition-all', player.menuOpen ? 'h-auto' : 'invisible h-0')}>
				{items.map((item, index) => {
					const Icon = item.icon
					return (
						<div key={item.id} className="menuItem flex flex-row">
							<Hint label={item.label} revealed={player.hintsOpen} side={onRight ? 'left' : 'right'}>
								<Button
									id={item.id}
									type="button"
									variant="control"
									size="control"
									aria-label={item.label}
									disabled={item.disabled}
									className={cn('player-control pointer-events-auto rounded-none [@media(max-height:360px)]:h-8', index === 0 && (onRight ? 'rounded-tl' : 'rounded-tr'))}
									onClick={item.onClick}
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
					'player-control pointer-events-auto rounded-none [@media(max-height:360px)]:h-8 aria-expanded:bg-accent aria-expanded:text-accent-foreground aria-expanded:shadow-inner',
					onRight ? (player.menuOpen ? 'rounded-bl' : 'rounded-l') : player.menuOpen ? 'rounded-br' : 'rounded-r',
				)}
				onClick={player.onMenu}
			>
				{player.menuOpen ? <X /> : <Menu />}
			</Button>
		</div>
	)
}
