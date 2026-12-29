import { Bug, SquareText } from 'lucide-react'
import { useRef } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

import type { PlayerController } from './use-player'

// Each browser maker's own instructions.
const cookieGuides = [
	{ name: 'Safari on iPhone', url: 'https://support.apple.com/guide/iphone/browse-the-web-privately-iphb01fc3c85/ios' },
	{ name: 'Safari on iPad', url: 'https://support.apple.com/guide/ipad/browse-the-web-privately-ipad8ea0fc1a/ipados' },
	{ name: 'Safari on Mac', url: 'https://support.apple.com/guide/safari/sfri40732' },
	{ name: 'Chrome', url: 'https://support.google.com/chrome/answer/95647' },
	{ name: 'Firefox', url: 'https://support.mozilla.org/en-US/kb/enhanced-tracking-protection-firefox-desktop' },
	{ name: 'Edge', url: 'https://support.microsoft.com/en-us/edge/learn-about-tracking-prevention-in-microsoft-edge' },
]

export function HowToDialog({ player }: { player: PlayerController }) {
	const bodyRef = useRef<HTMLDivElement>(null)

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
					<DialogDescription className="sr-only">How to play</DialogDescription>
					<h2 className="text-center text-sm font-medium uppercase">
						Watch & play on <strong className="font-medium">one</strong> screen
					</h2>
					<p className="mt-4 text-center">
						Easily find someone streaming Jackbox games and join in all from the same website. Get into a stream with under 8 viewers, where you are more likely to get a seat.
					</p>
					<ul className="mx-auto mt-4 flex max-w-fit flex-col gap-4 text-center">
						<li>
							📺
							<br />
							Find game sessions on Twitch
						</li>
						<li>
							📱
							<br />
							Watch and play on your smartphone or tablet
						</li>
						<li>
							🤝🏼
							<br />
							Make new friends
						</li>
						<li>
							👾
							<br />
							Play games even if you don't own any
						</li>
					</ul>
					<h2 className="mt-4 rounded bg-secondary p-1 text-center font-bold text-primary">How to play</h2>
					<p className="text-center">Use the find feature in the menu to browse game sessions or have one picked for you (requires a Twitch account).</p>
					<p className="text-center font-bold">OR</p>
					<p className="text-center">Paste a stream URL in the field above.</p>
					<p className="text-center font-bold">THEN</p>
					<p className="text-center">
						Find or ask for the 4-letter room code.
					</p>
					<p className="text-center">
						Enter the room code in the Jackbox{' '}
						<a href="#gameFrame" className="game-pane-btn" onClick={(event) => {
							event.preventDefault()
							player.onShowGame()
						}}>
							game pane
						</a>
						.
					</p>
					<p className="text-center">Game on!</p>
					<section id="chatHelp" aria-labelledby="chatHelpTitle" className="mt-4 flex flex-col gap-4 text-center">
						<h2 id="chatHelpTitle" className="rounded bg-secondary p-1 font-bold text-primary">
							Chat or follow not working?
						</h2>
						<p>If chat asks to use cookies, choose Grant storage access, then allow it.</p>
						<p>
							In Brave, tap the lion icon by the address bar and turn Shields off for this site.{' '}
							<a href="https://support.brave.app/hc/en-us/articles/360023646212" target="_blank" rel="noopener noreferrer">
								Brave's guide
							</a>
						</p>
						<p>In other browsers, check that cookies are not blocked for this site:</p>
						<ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
							{cookieGuides.map((guide) => (
								<li key={guide.name}>
									<a href={guide.url} target="_blank" rel="noopener noreferrer">
										{guide.name}
									</a>
								</li>
							))}
						</ul>
					</section>
					<div className="mt-8 flex flex-col items-center gap-4">
						<Button asChild variant="secondary" className="rounded-full no-underline">
							<a href="https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose" target="_blank" rel="noopener noreferrer">
								Report a <Bug data-icon="inline-end" />
							</a>
						</Button>
						<Button asChild variant="outline" className="rounded-full text-foreground no-underline">
							<a aria-label="About this project" href="https://www.yak-was-here.com/work/remote-jackbox-player" target="_blank" rel="noopener noreferrer">
								About this <SquareText data-icon="inline-end" />
							</a>
						</Button>
						<p className="text-center">
							Created by{' '}
							<a href="https://www.yak-was-here.com/" target="_blank" rel="noopener noreferrer">
								yak
							</a>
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
