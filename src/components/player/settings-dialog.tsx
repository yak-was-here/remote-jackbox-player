import { useRef } from 'react'

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { isViewId, VIEWER_LIMITS, type ViewerLimit, type ViewId } from '@/lib/storage'
import { cn } from '@/lib/utils'

import { TwitchGlyph } from './twitch-glyph'
import type { PlayerController } from './use-player'

const layouts: Array<{ value: ViewId; label: string }> = [
	{ value: 'swap', label: 'Swap' },
	{ value: 'split', label: 'Split' },
	{ value: 'scroll', label: 'Scroll' },
	{ value: 'swipe', label: 'Swipe' },
]

const viewerLimitLabel = (limit: ViewerLimit) => (limit === null ? 'No preference' : `${limit} or less`)

export function SettingsDialog({ player }: { player: PlayerController }) {
	const layoutRef = useRef<HTMLButtonElement>(null)
	const viewersRef = useRef<HTMLDivElement>(null)

	return (
		<Dialog open={player.settingsOpen} onOpenChange={player.setSettingsOpen}>
			<DialogContent
				id="settings"
				className="flex max-h-[85dvh] flex-col"
				onOpenAutoFocus={(event) => {
					const target = player.highlighted === 'layout' ? layoutRef.current : player.highlighted === 'viewers' ? viewersRef.current?.querySelector<HTMLElement>('[role="slider"]') : null
					if (!target) return
					event.preventDefault()
					target.focus()
				}}
			>
				<DialogHeader>
					<DialogTitle>Settings</DialogTitle>
					<DialogDescription className="sr-only">Saved on this device.</DialogDescription>
				</DialogHeader>
				{/* Only this scrolls, so the title and close button stay. The padding leaves room for focus rings and the switches' wider tap area. */}
				<div className="-mx-4 -my-2 flex min-h-0 flex-col">
				<ScrollArea id="settingsBody" className="px-4 py-2">
					<div
						id="layoutSetting"
						data-highlighted={player.highlighted === 'layout' || undefined}
						className={cn('-m-2 flex items-start justify-between gap-4 rounded-lg p-2', player.highlighted === 'layout' && 'highlight-flash')}
					>
						<div className="flex flex-col gap-1">
							<Label htmlFor="layoutSelect">Layout</Label>
							<p className="text-muted-foreground">By default, phones use Swap and larger screens use Split. A layout you pick is remembered.</p>
						</div>
						<Select
							value={player.view}
							onValueChange={(value) => {
								if (isViewId(value)) player.onSelectView(value)
							}}
						>
							<SelectTrigger id="layoutSelect" ref={layoutRef} className="w-24 shrink-0">
								<SelectValue />
							</SelectTrigger>
							<SelectContent position="popper" align="end">
								{layouts.map((layout) => (
									<SelectItem key={layout.value} value={layout.value}>
										{layout.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div
						id="viewerSetting"
						ref={viewersRef}
						data-highlighted={player.highlighted === 'viewers' || undefined}
						className={cn('-m-2 flex flex-col gap-2 rounded-lg p-2', player.highlighted === 'viewers' && 'highlight-flash')}
					>
						<div className="flex flex-col gap-1">
							<span id="viewerLimitLabel" className="font-medium">
								Prefer streams with this many viewers
							</span>
							<p className="text-muted-foreground">The find feature picks these first, where you are more likely to get a seat.</p>
						</div>
						<Slider
							id="viewerLimitSlider"
							className="py-2"
							min={0}
							max={VIEWER_LIMITS.length - 1}
							step={1}
							value={[VIEWER_LIMITS.indexOf(player.viewerLimit)]}
							onValueChange={([index]) => player.onViewerLimit(VIEWER_LIMITS[index])}
							thumbProps={{ 'aria-labelledby': 'viewerLimitLabel', 'aria-valuetext': viewerLimitLabel(player.viewerLimit) }}
						/>
						<div aria-hidden="true" className="grid grid-cols-3 text-xs text-muted-foreground">
							{VIEWER_LIMITS.map((limit) => (
								<span key={String(limit)} className={cn('first:text-left last:text-right', 'text-center', limit === player.viewerLimit && 'font-medium text-foreground')}>
									{viewerLimitLabel(limit)}
								</span>
							))}
						</div>
					</div>
					<div className="flex items-start justify-between gap-4">
						<div className="flex flex-col gap-1">
							<Label htmlFor="includeNaughtySwitch">Include The Jackbox Naughty Pack</Label>
							<p className="text-muted-foreground">The find feature skips them while this is off.</p>
						</div>
						<Switch id="includeNaughtySwitch" checked={player.includeNaughty} onCheckedChange={player.onIncludeNaughty} />
					</div>
					{/* Only where the question can be asked at all. */}
					{player.canFullscreen ? (
						<div className="flex items-start justify-between gap-4">
							<div className="flex flex-col gap-1">
								<Label htmlFor="askFullscreenSwitch">Ask to play in full screen</Label>
								<p className="text-muted-foreground">Asks each time the app is opened.</p>
							</div>
							<Switch id="askFullscreenSwitch" checked={player.askFullscreen} onCheckedChange={player.onAskFullscreen} />
						</div>
					) : null}
					<div className="flex items-center justify-between gap-4">
						<Label htmlFor="invertUiSwitch">Invert UI</Label>
						<Switch id="invertUiSwitch" checked={player.invertUi} onCheckedChange={player.onInvertUi} />
					</div>
					<div className="flex items-center justify-between gap-4">
						<div className="flex flex-col gap-1">
							<span className="font-medium">Twitch</span>
							<p className="text-muted-foreground">{player.authed ? 'Connected' : 'Not connected'}</p>
						</div>
						{player.authed ? (
							<Button id="disconnectTwitchButton" type="button" size="sm" variant="outline" onClick={() => void player.onRevoke()}>
								Disconnect
							</Button>
						) : (
							<Button id="connectTwitchButton" type="button" size="sm" onClick={player.onConnect}>
								Connect <TwitchGlyph data-icon="inline-end" />
							</Button>
						)}
					</div>
					{/* The notice is only ever about Brave. */}
					{player.isBrave ? (
						<div className="flex items-center justify-between gap-4">
							<div className="flex flex-col gap-1">
								<span className="font-medium">Brave sign-in help</span>
								<p className="text-muted-foreground">Shows the notice about Twitch sign-in again.</p>
							</div>
							<Button id="showBraveNoticeButton" type="button" size="sm" variant="outline" onClick={player.onShowBraveNotice}>
								Show
							</Button>
						</div>
					) : null}
					<AlertDialog>
						<AlertDialogTrigger asChild>
							<Button id="resetSettingsButton" type="button" size="sm" variant="destructive">
								Reset settings
							</Button>
						</AlertDialogTrigger>
						<AlertDialogContent>
							<AlertDialogHeader>
								<AlertDialogTitle>Reset settings?</AlertDialogTitle>
								<AlertDialogDescription>Every setting goes back to its default. Twitch stays connected.</AlertDialogDescription>
							</AlertDialogHeader>
							<AlertDialogFooter>
								<AlertDialogCancel>Cancel</AlertDialogCancel>
								<AlertDialogAction variant="destructive" onClick={player.onResetSettings}>
									Reset
								</AlertDialogAction>
							</AlertDialogFooter>
						</AlertDialogContent>
					</AlertDialog>
				</ScrollArea>
				</div>
			</DialogContent>
		</Dialog>
	)
}
