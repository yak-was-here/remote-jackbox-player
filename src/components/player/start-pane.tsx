import { CircleHelp, Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'

import { TwitchGlyph } from './twitch-glyph'
import type { PlayerController } from './use-player'

/** What the stream pane shows while there is no stream. */
export function StartPane({ player }: { player: PlayerController }) {
	const { t } = useI18n()

	// While out of focus nothing in it can be pressed, and a press anywhere on it closes the menu.
	return (
		<div id="startPane" className="absolute inset-0 overflow-y-auto" onClick={player.startBlurred ? player.onDismissMenu : undefined}>
			{/* Out of focus while control labels lie across it, so they are easier to read. */}
			<div inert={player.startBlurred} className={cn('flex min-h-full flex-col items-center justify-center gap-4 px-12 py-6 text-center text-lg transition-[filter,opacity]', player.startBlurred && 'opacity-60 blur-xs')}>
				<h1 className="text-3xl font-bold">
					<img src="/icons/icon-inverted.svg" alt="" width={64} height={64} className="mx-auto mb-3" />
					Remote Jackbox Player
				</h1>
				<p className="max-w-sm">{t('start.intro')}</p>
				{player.authed ? (
					<Button id="startFindButton" type="button" variant="secondary" className="rounded-full" onClick={player.onFind}>
						<Search data-icon="inline-start" /> {t('common.find')}
					</Button>
				) : (
					<Button id="startConnectButton" type="button" variant="secondary" className="rounded-full" onClick={player.onConnect}>
						{t('common.connect')} <TwitchGlyph data-icon="inline-end" />
					</Button>
				)}
				<Button type="button" variant="link" className="text-inherit underline" onClick={player.onHowTo}>
					<CircleHelp data-icon="inline-start" /> {t('common.howToPlay')}
				</Button>
			</div>
		</div>
	)
}
