import { CircleHelp, LayoutPanelLeft, Maximize, Minimize, RotateCw, Search, Settings, X, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/provider'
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
	const { t } = useI18n()
	// Split view shows both panes, so its reload button asks which one.
	const reloadLabel = t(player.view === 'split' ? 'menu.reload' : player.frontPane === 'stream' ? 'menu.reloadStream' : 'menu.reloadGame')
	const menuLabel = t(player.menuOpen ? 'menu.close' : 'menu.open')
	const fullscreen: MenuItem = {
		id: 'fullscreenButton',
		label: t(player.fullscreen ? 'menu.exitFullscreen' : 'menu.fullscreen'),
		icon: player.fullscreen ? Minimize : Maximize,
		onClick: player.onFullscreen,
	}
	// Listed top to bottom, ending next to the close button.
	const items: MenuItem[] = [
		{ id: 'howToButton', label: t('menu.howTo'), icon: CircleHelp, onClick: player.onHowTo },
		...(player.canFullscreen ? [fullscreen] : []),
		{ id: 'changeLayoutButton', label: t('menu.changeLayout'), icon: LayoutPanelLeft, onClick: player.onChangeLayout },
		{ id: 'settingsButton', label: t('menu.settings'), icon: Settings, onClick: player.onSettings },
		{ id: 'reloadButton', label: reloadLabel, icon: RotateCw, onClick: player.onReload },
		{ id: 'findStreamButton', label: t('common.find'), icon: Search, onClick: player.onFind },
	]
	// The menu sits on the side away from the thumb that uses the pane buttons.
	const onRight = !player.invertUi

	return (
		<div
			id="menu"
			className={cn('pointer-events-none absolute bottom-0 z-50 overflow-hidden text-2xl portrait:mb-36 landscape:mb-4', onRight ? 'right-0' : 'left-0')}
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
				title={menuLabel}
				aria-label={menuLabel}
				aria-expanded={player.menuOpen}
				aria-controls="menuItems"
				className={cn(
					'player-control pointer-events-auto flex rounded-none [@media(max-height:360px)]:h-8 aria-expanded:bg-accent aria-expanded:text-accent-foreground aria-expanded:shadow-inner',
					// On the left it is beside the video, which its shadow must not reach.
					!onRight && 'shadow-none',
					onRight ? (player.menuOpen ? 'rounded-bl' : 'rounded-l') : player.menuOpen ? 'rounded-br' : 'rounded-r',
				)}
				onClick={player.onMenu}
			>
				{player.menuOpen ? <X /> : <img src="/icons/jack.svg" alt="" className="size-6" />}
			</Button>
		</div>
	)
}
