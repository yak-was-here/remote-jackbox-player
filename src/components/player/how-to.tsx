import { Bug, SquareText } from 'lucide-react'
import { useRef } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useI18n } from '@/i18n/provider'
import type { MessageKey } from '@/i18n/messages'

import type { PlayerController } from './use-player'

// Each browser maker's own instructions. A browser's name is translated only where it says more than the name.
const cookieGuides: Array<{ brand?: string; labelKey?: MessageKey; url: string }> = [
	{ labelKey: 'chatHelp.safariIphone', url: 'https://support.apple.com/guide/iphone/browse-the-web-privately-iphb01fc3c85/ios' },
	{ labelKey: 'chatHelp.safariIpad', url: 'https://support.apple.com/guide/ipad/browse-the-web-privately-ipad8ea0fc1a/ipados' },
	{ labelKey: 'chatHelp.safariMac', url: 'https://support.apple.com/guide/safari/sfri40732' },
	{ brand: 'Chrome', url: 'https://support.google.com/chrome/answer/95647' },
	{ brand: 'Firefox', url: 'https://support.mozilla.org/en-US/kb/enhanced-tracking-protection-firefox-desktop' },
	{ brand: 'Edge', url: 'https://support.microsoft.com/edge/learn-about-tracking-prevention-in-microsoft-edge' },
]

export function HowToDialog({ player }: { player: PlayerController }) {
	const bodyRef = useRef<HTMLDivElement>(null)
	const { t, rich } = useI18n()

	return (
		<Dialog open={player.howToOpen} onOpenChange={player.setHowToOpen}>
			<DialogContent
				id="howTo"
				className="pane-background flex max-h-[85dvh] flex-col px-0 pt-11 text-lg sm:max-w-xl"
				// Focusing the first link would scroll past the top. The scrolling part takes the arrow keys.
				onOpenAutoFocus={(event) => {
					event.preventDefault()
					bodyRef.current?.focus()
					if (player.chatHelpWanted) document.getElementById('chatHelp')?.scrollIntoView({ block: 'start' })
				}}
			>
				{/* Starts below the close button, which stays put while this scrolls. */}
				<div ref={bodyRef} id="howToBody" tabIndex={-1} className="flex min-h-0 flex-col gap-4 overflow-y-auto px-8 pb-4 outline-none">
					<DialogTitle className="text-center text-3xl leading-tight font-bold">
						<img src="/icons/icon-inverted.svg" alt="" width={64} height={64} className="mx-auto mb-3" />
						Remote Jackbox Player
					</DialogTitle>
					<DialogDescription className="sr-only">{t('common.howToPlay')}</DialogDescription>
					<h2 className="text-center text-sm font-medium uppercase">
						{rich('howTo.tagline', { strong: (text) => <strong className="font-medium">{text}</strong> })}
					</h2>
					<p className="mt-4 text-center">
						{t('howTo.summary')}
					</p>
					<ul className="mx-auto mt-4 flex max-w-fit flex-col gap-4 text-center">
						<li>
							📺
							<br />
							{t('howTo.featureFind')}
						</li>
						<li>
							📱
							<br />
							{t('howTo.featurePhone')}
						</li>
						<li>
							🤝🏼
							<br />
							{t('howTo.featureFriends')}
						</li>
						<li>
							👾
							<br />
							{t('howTo.featureNoGames')}
						</li>
					</ul>
					<h2 className="mt-4 rounded bg-secondary p-1 text-center font-bold text-primary">{t('common.howToPlay')}</h2>
					<p className="text-center">{t('howTo.stepFind')}</p>
					<p className="text-center font-bold">{t('howTo.or')}</p>
					<p className="text-center">{t('howTo.stepPaste')}</p>
					<p className="text-center font-bold">{t('howTo.then')}</p>
					<p className="text-center">{t('howTo.stepCode')}</p>
					<p className="text-center">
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
					<p className="text-center">{t('howTo.gameOn')}</p>
					<section id="chatHelp" aria-labelledby="chatHelpTitle" className="mt-4 flex flex-col gap-4 text-center">
						<h2 id="chatHelpTitle" className="rounded bg-secondary p-1 font-bold text-primary">
							{t('chatHelp.title')}
						</h2>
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
						<Button asChild variant="secondary" className="rounded-full no-underline">
							<a href="https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose" target="_blank" rel="noopener noreferrer">
								{t('howTo.report')} <Bug data-icon="inline-end" />
							</a>
						</Button>
						<Button asChild variant="outline" className="rounded-full text-foreground no-underline">
							<a aria-label={t('howTo.aboutLabel')} href="https://www.yak-was-here.com/work/remote-jackbox-player" target="_blank" rel="noopener noreferrer">
								{t('howTo.about')} <SquareText data-icon="inline-end" />
							</a>
						</Button>
						<p className="text-center">
							{rich('howTo.createdBy', {
								link: (text) => (
									<a href="https://www.yak-was-here.com/" target="_blank" rel="noopener noreferrer">
										{text}
									</a>
								),
							})}
							<br />
							<a href="https://x.com/yak_was_here" target="_blank" rel="noopener noreferrer">
								X
							</a>
							<span aria-hidden="true"> · </span>
							<a href="https://github.com/yak-was-here/" target="_blank" rel="noopener noreferrer">
								GitHub
							</a>
						</p>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	)
}
