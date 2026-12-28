import { Bug } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

import type { PlayerController } from './use-player'

export function HowToDialog({ player }: { player: PlayerController }) {
	return (
		<Dialog open={player.howToOpen} onOpenChange={player.setHowToOpen}>
			<DialogContent
				id="howTo"
				tabIndex={-1}
				className="pane-background max-h-[85dvh] overflow-y-auto text-lg sm:max-w-xl"
				// Focusing the first link would scroll past the top.
				onOpenAutoFocus={(event) => {
					event.preventDefault()
					;(event.currentTarget as HTMLElement).focus()
				}}
			>
				<div className="flex flex-col gap-4 px-4 pt-8 pb-4">
					<DialogTitle className="text-center text-3xl leading-tight font-bold">
						🎮
						<br />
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
					<p className="text-center">Use the find feature in the top right to get a game session (requires a Twitch account).</p>
					<p className="text-center font-bold">OR</p>
					<p className="text-center">Paste a stream URL in the field above (or select one from the drop-down that appears).</p>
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
					<div className="mt-8 flex flex-col items-center gap-4">
						<Button asChild variant="secondary" className="rounded-full">
							<a href="https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose" target="_blank" rel="noopener noreferrer">
								Report a <Bug data-icon="inline-end" />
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
