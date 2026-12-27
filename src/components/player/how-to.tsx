import { Ban, Bug, Gamepad2, Handshake, Joystick, Smartphone, Tv } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'

import type { PlayerController } from './use-player'
import { TwitchGlyph } from './twitch-glyph'

export function HowTo({ player }: { player: PlayerController }) {
	return (
		<div id="howTo" className="how-to-pane absolute inset-0 overflow-hidden text-lg">
			<ScrollArea className="size-full">
				<div className="mx-auto flex max-w-3xl flex-col gap-4 px-10 pt-14 pb-24">
					<h1 className="text-center text-3xl font-bold">
						<Gamepad2 className="mx-auto mb-1 size-9 text-amber-300" aria-hidden="true" />
						Remote Jackbox Player
					</h1>
					<h2 className="text-center text-sm font-medium uppercase">
						Watch & play on <strong className="font-medium">one</strong> screen
					</h2>
					<p className="mt-4 text-center">
						Easily find someone streaming Jackbox games and join in all from the same website.
					</p>
					<ul className="mx-auto mt-4 flex max-w-fit flex-col gap-4 text-center">
						<li>
							<Tv className="mx-auto mb-1 size-6 text-amber-300" aria-hidden="true" />
							Find game sessions on Twitch
						</li>
						<li>
							<Smartphone className="mx-auto mb-1 size-6 text-amber-300" aria-hidden="true" />
							Watch and play on your smartphone or tablet
						</li>
						<li>
							<Handshake className="mx-auto mb-1 size-6 text-amber-300" aria-hidden="true" />
							Make new friends
						</li>
						<li>
							<Joystick className="mx-auto mb-1 size-6 text-amber-300" aria-hidden="true" />
							Play games even if you don't own any
						</li>
					</ul>
					<h2 className="mt-4 rounded bg-[#5c3c8c] p-1 text-center font-bold text-white">How to play</h2>
					<p className="text-center">Hit random in the top right to find a game session (requires a Twitch account).</p>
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
						{player.revokePhase !== 'hidden' ? (
							<Button
								id="revokeTwitchBtn"
								type="button"
								variant="secondary"
								className="rounded-full"
								disabled={player.revokePhase === 'done'}
								onClick={() => void player.onRevoke()}
							>
								{player.revokePhase === 'done' ? (
									'Done'
								) : (
									<>
										<Ban data-icon="inline-start" /> Revoke <TwitchGlyph data-icon="inline-start" /> access
									</>
								)}
							</Button>
						) : null}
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
							</a>{' '}
							<a href="https://github.com/yak-was-here/" target="_blank" rel="noopener noreferrer">
								GitHub
							</a>
						</p>
					</div>
				</div>
			</ScrollArea>
		</div>
	)
}
