import { Bug, Search, SquareText } from 'lucide-react'
import { useRef } from 'react'
import { flushSync } from 'react-dom'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'

import type { PlayerController } from './use-player'

// Each browser maker's own instructions for making an exception for one site. Safari has no such thing.
const cookieGuides = [
	{ name: 'Chrome', url: 'https://support.google.com/chrome/answer/95647#:~:text=Allow%20third%2Dparty%20cookies%20for%20a%20specific%20site' },
	{ name: 'Firefox', url: 'https://support.mozilla.org/en-US/kb/enhanced-tracking-protection-firefox-desktop' },
	{ name: 'Edge', url: 'https://support.microsoft.com/en-us/edge/manage-cookies-in-microsoft-edge-view-allow-block-delete-and-use#:~:text=Allow%20cookies%20from%20a%20specific%20site' },
	{ name: 'Opera', url: 'https://help.opera.com/en/latest/web-preferences/#cookies' },
	{ name: 'Opera ad blocker', url: 'https://help.opera.com/en/latest/security-and-privacy/#adBlocker' },
]

export function HowToDialog({ player }: { player: PlayerController }) {
	const bodyRef = useRef<HTMLDivElement>(null)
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
					<DialogDescription className="sr-only">How to play</DialogDescription>
					<p className="mt-4 text-center">
						Find and join live streamed Jackbox games from a single app. Get a player seat by joining sessions with less than 8 participants.
					</p>
					<h2 className="mt-4 rounded bg-secondary p-1 text-center font-bold text-primary">How to play</h2>
					<p className="text-center">
						Use{' '}
						<Button id="howToFindButton" type="button" size="sm" variant="secondary" className="mx-1 rounded-full align-middle" onClick={player.onHowToFind}>
							<Search data-icon="inline-start" /> Find
						</Button>{' '}
						to browse sessions or join a random stream (requires a Twitch account).
					</p>
					<p className="text-center font-bold">OR</p>
					<p className="text-center">
						Paste a stream URL into{' '}
						<a
							href="#streamURL"
							onClick={(event) => {
								event.preventDefault()
								// Closed before the tap is over, so the field can take focus and bring up the keyboard.
								flushSync(player.onEnterUrl)
								player.inputRef.current?.focus()
							}}
						>
							the bar
						</a>
						.
					</p>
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
					<section id="chatHelp" aria-labelledby="chatHelpTitle" className="mt-4 flex flex-col gap-4 text-center">
						<h2 id="chatHelpTitle" className="rounded bg-secondary p-1 font-bold text-primary">
							Stuck logging in to Twitch?
						</h2>
						<p>
							If following or chatting in the stream asks you to log in again, even after you have, your browser is stopping the sign-in from completing. Until it completes, you can't follow or chat.
						</p>
						<p>If chat asks to use cookies, choose Grant storage access, then allow it. In Safari, this is the only step you need, since it has no cookie setting for a single site.</p>
						<p>
							In the Brave browser, tap the lion icon by the address bar and turn Shields off for this site.{' '}
							<a href="https://support.brave.app/hc/en-us/articles/360023646212" target="_blank" rel="noopener noreferrer">
								Brave browser guide
							</a>
						</p>
						<p>Still can't log in? Turn off any other ad blocker or privacy extension for this site, or at least stop it and your browser from blocking third-party cookies:</p>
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
						<Button asChild variant="secondary" className="rounded-full no-underline">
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
				</ScrollArea>
			</DialogContent>
		</Dialog>
	)
}
