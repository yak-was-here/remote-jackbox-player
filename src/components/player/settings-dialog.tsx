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
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { isLocale, LOCALE_NAMES, LOCALES, matchLocale } from '@/i18n/locales'
import type { MessageKey } from '@/i18n/messages'
import { useI18n } from '@/i18n/provider'
import { isViewId, VIEW_IDS, type ViewId } from '@/lib/storage'
import { GAME_SITES } from '@/lib/stream-url'
import { cn } from '@/lib/utils'

import { BrandHeader, HowToCorner } from './brand-header'
import { TwitchGlyph } from './twitch-glyph'
import type { PlayerController } from './use-player'

const layoutLabels: Record<ViewId, MessageKey> = {
	swap: 'settings.layoutSwap',
	split: 'settings.layoutSplit',
	scroll: 'settings.layoutScroll',
	swipe: 'settings.layoutSwipe',
}

// The order they are listed in.
const layouts: ViewId[] = ['swap', ...VIEW_IDS.filter((view) => view !== 'swap')]

/**
 * First in Settings, so it can be found by someone who cannot read the current language.
 * Its own component so it renders only while the dialog is open, when `navigator` is the browser's.
 */
function LanguageSetting() {
	const { t, preference, setPreference } = useI18n()

	return (
		<div id="languageSetting" className="flex flex-col gap-2">
			<div className="flex flex-col gap-1">
				<Label htmlFor="languageSelect">
					{t('settings.language')}
				</Label>
				<p className="text-muted-foreground">{t('settings.languageHelp')}</p>
			</div>
			<Select
				value={preference}
				onValueChange={(value) => {
					if (value === 'device' || isLocale(value)) setPreference(value)
				}}
			>
				<SelectTrigger id="languageSelect" className="w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent position="popper" align="start">
					<SelectItem value="device">{t('settings.languageDevice', { language: LOCALE_NAMES[matchLocale(navigator.languages)] })}</SelectItem>
					{LOCALES.map((id) => (
						<SelectItem key={id} value={id} lang={id}>
							{LOCALE_NAMES[id]}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	)
}

export function SettingsDialog({ player }: { player: PlayerController }) {
	const layoutRef = useRef<HTMLButtonElement>(null)
	const { t } = useI18n()

	return (
		<Dialog open={player.settingsOpen} onOpenChange={player.setSettingsOpen}>
			<DialogContent
				id="settings"
				className="flex max-h-[85dvh] flex-col"
				onOpenAutoFocus={(event) => {
					const target = player.highlighted === 'layout' ? layoutRef.current : null
					if (!target) return
					event.preventDefault()
					target.focus()
				}}
			>
				<BrandHeader title={t('settings.title')} description={t('settings.description')} />
				{/* Only this scrolls, so the title and close button stay. The padding leaves room for focus rings and the switches' wider tap area. */}
				<div className="-mx-4 -my-2 flex min-h-0 flex-col">
				<ScrollArea id="settingsBody" className="px-4 py-2">
					<LanguageSetting />
					<div
						id="layoutSetting"
						data-highlighted={player.highlighted === 'layout' || undefined}
						className={cn('-m-2 flex items-start justify-between gap-4 rounded-lg p-2', player.highlighted === 'layout' && 'highlight-flash')}
					>
						<div className="flex flex-col gap-1">
							<Label htmlFor="layoutSelect">{t('settings.layout')}</Label>
							<p className="text-muted-foreground">{t('settings.layoutHelp')}</p>
						</div>
						<Select
							value={player.view}
							onValueChange={(value) => {
								if (isViewId(value)) player.onSelectView(value)
							}}
						>
							<SelectTrigger id="layoutSelect" ref={layoutRef} className="w-fit min-w-24 shrink-0">
								<SelectValue />
							</SelectTrigger>
							<SelectContent position="popper" align="end">
								{layouts.map((view) => (
									<SelectItem key={view} value={view}>
										{t(layoutLabels[view])}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div className="flex items-start justify-between gap-4">
						<div className="flex flex-col gap-1">
							<Label htmlFor="includeNaughtySwitch">{t('settings.naughty')}</Label>
							<p className="text-muted-foreground">{t('settings.naughtyHelp')}</p>
						</div>
						<Switch id="includeNaughtySwitch" checked={player.includeNaughty} onCheckedChange={player.onIncludeNaughty} />
					</div>
					<div className="flex items-start justify-between gap-4">
						<div className="flex flex-col gap-1">
							<Label htmlFor="lowQualityFilterSwitch">{t('settings.lowQuality')}</Label>
							<p className="text-muted-foreground">{t('settings.lowQualityHelp')}</p>
						</div>
						<Switch id="lowQualityFilterSwitch" checked={player.lowQualityFilter} onCheckedChange={player.onLowQualityFilter} />
					</div>
					{player.offersGameSites ? (
						<div id="gameSiteSetting" className="flex flex-col gap-2">
							<div className="flex flex-col gap-1">
								<Label htmlFor="gameSiteSelect">{t('settings.gameSite')}</Label>
								<p className="text-muted-foreground">{t('settings.gameSiteHelp')}</p>
							</div>
							<Select
								value={player.gameSite}
								onValueChange={(value) => {
									const site = GAME_SITES.find((id) => id === value)
									if (site) player.onGameSite(site)
								}}
							>
								<SelectTrigger id="gameSiteSelect" className="w-full">
									<SelectValue />
								</SelectTrigger>
								<SelectContent position="popper" align="start">
									{GAME_SITES.map((site) => (
										<SelectItem key={site} value={site}>
											{t(`gameSite.${site}`)}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					) : null}
					{/* Only where the question can be asked at all. */}
					{player.canFullscreen ? (
						<div className="flex items-start justify-between gap-4">
							<div className="flex flex-col gap-1">
								<Label htmlFor="askFullscreenSwitch">{t('settings.askFullscreen')}</Label>
								<p className="text-muted-foreground">{t('settings.askFullscreenHelp')}</p>
							</div>
							<Switch id="askFullscreenSwitch" checked={player.askFullscreen} onCheckedChange={player.onAskFullscreen} />
						</div>
					) : null}
					<div className="flex items-center justify-between gap-4">
						<Label htmlFor="invertUiSwitch">{t('settings.invertUi')}</Label>
						<Switch id="invertUiSwitch" checked={player.invertUi} onCheckedChange={player.onInvertUi} />
					</div>
					<div className="flex flex-col gap-2">
						<div className="flex items-center justify-between gap-4">
							<div className="flex flex-col gap-1">
								<span className="font-medium">{t('settings.twitch')}</span>
								<p className="text-muted-foreground">{t(player.authed ? 'settings.connected' : 'settings.notConnected')}</p>
							</div>
							{player.authed ? (
								<Button id="disconnectTwitchButton" type="button" size="sm" variant="outline" onClick={() => void player.onRevoke()}>
									{t('settings.disconnect')}
								</Button>
							) : (
								<Button id="connectTwitchButton" type="button" size="sm" onClick={player.onConnect}>
									{t('common.connect')} <TwitchGlyph data-icon="inline-end" />
								</Button>
							)}
						</div>
						{/* Disconnect cannot reach the sign-in inside Twitch's own frames. */}
						<p id="twitchSignInNote" className="text-muted-foreground">{t('settings.disconnectNote')}</p>
					</div>
					{/* The notice is only ever about Brave. */}
					{player.isBrave ? (
						<div className="flex items-center justify-between gap-4">
							<div className="flex flex-col gap-1">
								<span className="font-medium">{t('settings.braveHelp')}</span>
								<p className="text-muted-foreground">{t('settings.braveHelpText')}</p>
							</div>
							<Button id="showBraveNoticeButton" type="button" size="sm" variant="outline" onClick={player.onShowBraveNotice}>
								{t('settings.braveShow')}
							</Button>
						</div>
					) : null}
					<AlertDialog>
						<AlertDialogTrigger asChild>
							<Button id="resetSettingsButton" type="button" size="sm" variant="destructive">
								{t('settings.reset')}
							</Button>
						</AlertDialogTrigger>
						<AlertDialogContent>
							<AlertDialogHeader>
								<AlertDialogTitle>{t('settings.resetTitle')}</AlertDialogTitle>
								<AlertDialogDescription>{t('settings.resetBody')}</AlertDialogDescription>
							</AlertDialogHeader>
							<AlertDialogFooter>
								<AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
								<AlertDialogAction variant="destructive" onClick={player.onResetSettings}>
									{t('settings.resetConfirm')}
								</AlertDialogAction>
							</AlertDialogFooter>
						</AlertDialogContent>
					</AlertDialog>
				</ScrollArea>
				</div>
				<HowToCorner onClick={player.onHowTo} />
			</DialogContent>
		</Dialog>
	)
}
