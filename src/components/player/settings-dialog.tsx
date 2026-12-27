import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

import { TwitchGlyph } from './twitch-glyph'
import type { PlayerController } from './use-player'

export function SettingsDialog({ player }: { player: PlayerController }) {
	return (
		<Dialog open={player.settingsOpen} onOpenChange={player.setSettingsOpen}>
			<DialogContent id="settings">
				<DialogHeader>
					<DialogTitle>Settings</DialogTitle>
					<DialogDescription className="sr-only">Saved on this device.</DialogDescription>
				</DialogHeader>
				<div className="flex items-start justify-between gap-4">
					<div className="flex flex-col gap-1">
						<Label htmlFor="preferSmallSwitch">Prefer streams with 8 or fewer viewers</Label>
						<p className="text-muted-foreground">Find picks these first, where you are more likely to get a seat.</p>
					</div>
					<Switch id="preferSmallSwitch" checked={player.preferSmall} onCheckedChange={player.onPreferSmall} />
				</div>
				<div className="flex items-start justify-between gap-4">
					<div className="flex flex-col gap-1">
						<Label htmlFor="includeNaughtySwitch">Include The Jackbox Naughty Pack</Label>
						<p className="text-muted-foreground">Adult games. Find and your followed list skip them while this is off.</p>
					</div>
					<Switch id="includeNaughtySwitch" checked={player.includeNaughty} onCheckedChange={player.onIncludeNaughty} />
				</div>
				<div className="flex items-center justify-between gap-4">
					<span id="handednessLabel" className="font-medium">
						Controls
					</span>
					<div className="flex" role="group" aria-labelledby="handednessLabel">
						{(['left', 'right'] as const).map((side) => (
							<Button
								key={side}
								type="button"
								size="sm"
								variant={player.handedness === side ? 'default' : 'outline'}
								className={side === 'left' ? 'rounded-r-none' : 'rounded-l-none'}
								aria-pressed={player.handedness === side}
								onClick={() => player.onHandedness(side)}
							>
								{side === 'left' ? 'Left-handed' : 'Right-handed'}
							</Button>
						))}
					</div>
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
			</DialogContent>
		</Dialog>
	)
}
