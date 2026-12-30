import { Binoculars, Bug, ClipboardPaste, Keyboard, Search, SquareText } from 'lucide-react'
import { useRef } from 'react'
import { flushSync } from 'react-dom'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { MessageKey } from '@/i18n/messages'
import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'

import { version } from '../../../package.json'

import { GitHubGlyph, XGlyph, YakGlyph } from './brand-glyphs'
import type { PlayerController } from './use-player'

// Each browser maker's own instructions for making an exception for one site. Safari has no such thing.
// A browser's name is translated only where it says more than the name.
const cookieGuides: Array<{ brand?: string; labelKey?: MessageKey; url: string }> = [
	{ brand: 'Chrome', url: 'https://support.google.com/chrome/answer/95647#:~:text=Allow%20third%2Dparty%20cookies%20for%20a%20specific%20site' },
	{ brand: 'Firefox', url: 'https://support.mozilla.org/en-US/kb/enhanced-tracking-protection-firefox-desktop' },
	{ brand: 'Edge', url: 'https://support.microsoft.com/edge/manage-cookies-in-microsoft-edge-view-allow-block-delete-and-use#:~:text=Allow%20cookies%20from%20a%20specific%20site' },
	{ brand: 'Opera', url: 'https://help.opera.com/en/latest/web-preferences/#cookies' },
	{ labelKey: 'chatHelp.operaAdBlocker', url: 'https://help.opera.com/en/latest/security-and-privacy/#adBlocker' },
]

// The same in every language.
const versionLabel = `v${version}`

// Sits in the line of text, before the step it stands for.
const stepIcon = 'mr-2 inline-block size-5 align-[-0.2em]'

// An outline around a link that is a picture, or starts with one, so it reads as something to press.
const chip = 'inline-flex items-center justify-center rounded-full border border-white/60 no-underline hover:bg-white/15'

export function HowToDialog({ player }: { player: PlayerController }) {
	const bodyRef = useRef<HTMLDivElement>(null)
	const { t, rich } = useI18n()
	// Where it was read up to, for the next time it opens.
	const scrolledRef = useRef(0)

	return (
		<Dialog open={player.howToOpen} onOpenChange={player.setHowToOpen}>
			<DialogContent
				id="howTo"
				className="pane-background flex max-h-[85dvh] flex-col px-0 pt-11 text-lg sm:max-w-xl"
				// Focusing the first link would scroll past the top. The scrolling part takes the arrow keys.
				onOpenAutoFocus={(event) => {
					event.preventDefault()
					const body = bodyRef.current
					if (body) {
						body.focus()
						body.scrollTop = scrolledRef.current
					}
					if (player.chatHelpWanted) document.getElementById('chatHelp')?.scrollIntoView({ block: 'start' })
				}}
			>
				{/* Starts below the close button, which stays put while this scrolls. */}
				<ScrollArea
					ref={bodyRef}
					id="howToBody"
					tabIndex={-1}
					onScroll={(event) => {
						scrolledRef.current = event.currentTarget.scrollTop
					}} className="px-8 pb-4" trackClassName="right-1 bg-white/20" thumbClassName="bg-white/80">
					<DialogTitle className="text-center text-3xl leading-tight font-bold">
						<img src="/icons/icon-inverted.svg" alt="" width={64} height={64} className="mx-auto mb-3" />
						Remote Jackbox Player
					</DialogTitle>
					<DialogDescription className="sr-only">{t('common.howToPlay')}</DialogDescription>
					<p className="mt-4 text-center">
						{t('howTo.summary')}
					</p>
					<h2 className="mt-4 rounded bg-secondary p-1 text-center font-bold text-primary">{t('common.howToPlay')}</h2>
					<p className="text-center">
						{rich('howTo.stepFind', {
							find: (text) => (
								<Button id="howToFindButton" type="button" size="sm" variant="secondary" className="mx-1 rounded-full align-middle" onClick={player.onHowToFind}>
									<Search data-icon="inline-start" /> {text}
								</Button>
							),
						})}
					</p>
					<p className="text-center font-bold">{t('howTo.or')}</p>
					<p className="text-center">
						<ClipboardPaste className={stepIcon} />
						{rich('howTo.stepPaste', {
							link: (text) => (
								<a
									href="#streamURL"
									onClick={(event) => {
										event.preventDefault()
										// Closed before the tap is over, so the field can take focus and bring up the keyboard.
										flushSync(player.onEnterUrl)
										player.inputRef.current?.focus()
									}}
								>
									{text}
								</a>
							),
						})}
					</p>
					<p className="text-center font-bold">{t('howTo.then')}</p>
					<p className="text-center">
						<Binoculars className={stepIcon} />
						{t('howTo.stepCode')}
					</p>
					<p className="text-center">
						<Keyboard className={stepIcon} />
						{rich('howTo.stepEnter', {
							link: (text) => (
								<a href="#gameFrame" className="game-pane-btn" onClick={(event) => {
									event.preventDefault()
									player.onShowGame()
								}}>
									{text}
								</a>
							),
						})}
					</p>
					<section id="chatHelp" aria-labelledby="chatHelpTitle" className="mt-4 flex flex-col gap-4 text-center">
						<h2 id="chatHelpTitle" className="rounded bg-secondary p-1 font-bold text-primary">
							{t('chatHelp.title')}
						</h2>
						<p>{t('chatHelp.loop')}</p>
						<p>{t('chatHelp.storage')}</p>
						<p>
							{t('chatHelp.brave')}{' '}
							<a href="https://support.brave.app/hc/en-us/articles/360023646212" target="_blank" rel="noopener noreferrer">
								{t('chatHelp.braveGuide')}
							</a>
						</p>
						<p>{t('chatHelp.others')}</p>
						<ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
							{cookieGuides.map((guide) => (
								<li key={guide.url}>
									<a href={guide.url} target="_blank" rel="noopener noreferrer">
										{guide.labelKey ? t(guide.labelKey) : guide.brand}
									</a>
								</li>
							))}
						</ul>
					</section>
					<div className="mt-8 flex flex-col items-center gap-4">
						<p id="appVersion" className="text-center text-sm">{versionLabel}</p>
						<Button asChild variant="secondary" className="rounded-full no-underline">
							<a href="https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose" target="_blank" rel="noopener noreferrer">
								{t('howTo.report')} <Bug data-icon="inline-end" />
							</a>
						</Button>
						<Button asChild variant="secondary" className="rounded-full no-underline">
							<a aria-label={t('howTo.aboutLabel')} href="https://www.yak-was-here.com/work/remote-jackbox-player" target="_blank" rel="noopener noreferrer">
								{t('howTo.about')} <SquareText data-icon="inline-end" />
							</a>
						</Button>
						<p className="text-center">
							{rich('howTo.createdBy', {
								link: (text) => (
									<a id="makerLink" href="https://www.yak-was-here.com/" target="_blank" rel="noopener noreferrer" className={cn(chip, 'ml-1 gap-1.5 px-3 py-0.5 align-middle')}>
										<YakGlyph className="size-5" /> {text}
									</a>
								),
							})}
						</p>
						<div className="flex gap-3">
							<a aria-label="X" href="https://x.com/yak_was_here" target="_blank" rel="noopener noreferrer" className={cn(chip, 'size-10')}>
								<XGlyph className="size-4.5" />
							</a>
							<a aria-label="GitHub" href="https://github.com/yak-was-here/" target="_blank" rel="noopener noreferrer" className={cn(chip, 'size-10')}>
								<GitHubGlyph className="size-5" />
							</a>
						</div>
					</div>
				</ScrollArea>
			</DialogContent>
		</Dialog>
	)
}
