import { Link, Search, X } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { formatViewerCount } from '@/lib/twitch'

import { Hint } from './hint'
import type { PlayerController } from './use-player'
import { TwitchGlyph } from './twitch-glyph'

export function StreamBar({ player }: { player: PlayerController }) {
	return (
		<div
			id="streamURLBar"
			className={cn(
				'pointer-events-auto absolute top-0 left-0 z-50 w-full text-2xl transition-transform duration-1000',
				player.uiOpen ? 'translate-y-0' : '-translate-y-full',
			)}
			onMouseEnter={player.stopPeek}
		>
			<div id="streamURLBarControls" className="flex min-h-10 w-full items-stretch shadow-lg" role="navigation">
				<form id="streamURLForm" className="min-w-0 flex-1" autoComplete="off" onSubmit={player.onSubmit}>
					<Field className="gap-0">
						<FieldLabel htmlFor="streamURL" className="sr-only">
							Stream URL
						</FieldLabel>
						<InputGroup className="h-10 rounded-none border-0 bg-input shadow-none">
							<InputGroupInput
								ref={player.inputRef}
								id="streamURL"
								type="url"
								name="streamURL"
								placeholder="Browse your streams"
								pattern="https://.*"
								title="Enter a stream URL"
								required
								value={player.draft}
								disabled={player.searching}
								className="h-10 rounded-none border-0 bg-transparent text-center text-base placeholder:font-semibold"
								onChange={(event) => player.onDraftChange(event.target.value)}
								onFocus={player.onDraftFocus}
								onBlur={player.onDraftBlur}
							/>
							<InputGroupAddon align="inline-end" className="gap-0 p-0 has-[>button]:mr-0">
								{player.draft !== '' && !player.searching ? (
									<InputGroupButton
										id="clearStreamButton"
										type="button"
										size="icon-sm"
										className="size-10 rounded-none"
										aria-label="Clear stream URL"
										title="Clear"
										onMouseDown={(event) => event.preventDefault()}
										onClick={player.onClear}
									>
										<X />
									</InputGroupButton>
								) : null}
								<Hint label="Find" revealed={player.hintsOpen && player.uiOpen} side="bottom" align="end" alignOffset={20}>
									<InputGroupButton
										id="findStreamButton"
										type="button"
										variant="control"
										size="icon-sm"
										className="player-control size-10 rounded-none"
										aria-label="Find a stream"
										onClick={player.onFind}
									>
										<Search />
									</InputGroupButton>
								</Hint>
								<Hint label="Share" revealed={player.hintsOpen && player.uiOpen} side="bottom" align="end">
									<InputGroupButton
										id="shareButton"
										type="button"
										variant="control"
										size="icon-sm"
										className="player-control size-10 rounded-none rounded-r"
										aria-label="Share"
										onClick={() => void player.onShare()}
									>
										<Link />
									</InputGroupButton>
								</Hint>
							</InputGroupAddon>
						</InputGroup>
					</Field>
				</form>
				<div
					id="shareText"
					role="alert"
					className={cn(
						'flex h-10 items-center overflow-hidden whitespace-nowrap bg-accent text-base text-accent-foreground transition-all duration-1000',
						// As wide as the message, up to a limit the change can animate to.
						player.shareNotice ? 'max-w-48 px-3' : 'max-w-0',
					)}
				>
					URL Copied
				</div>
			</div>
			{/* Hangs below the bar without adding to its height, so it slides exactly as far as the panes move. */}
			<div className={cn('absolute inset-x-0 top-full', !player.uiOpen && 'invisible')}>
				{player.statusMessage ? (
					<Alert>
						<AlertDescription>{player.statusMessage}</AlertDescription>
					</Alert>
				) : null}
				<div
					id="followedStreamsListWrapper"
					className={cn(
						'origin-top overflow-hidden bg-popover text-base text-popover-foreground shadow-md transition-transform',
						player.followedOpen ? 'scale-y-100' : 'scale-y-0',
					)}
					onMouseDown={(event) => event.preventDefault()}
				>
					<ScrollArea className="max-h-64">
						<div id="followedStreamsList">
							{player.followedNeedsAuth ? (
								<div className="p-2 text-center">
									Want to see which of your followed Twitch streams are playing Jackbox games?
									<br />
									<Button id="authorizeTwitchAccessButton" type="button" className="mt-1" onClick={player.onAuthorize}>
										Authorize <TwitchGlyph data-icon="inline-end" /> access
									</Button>
								</div>
							) : null}
							{!player.followedNeedsAuth && player.followedStreams.length === 0 && player.followedStatus === null && player.followedOpen ? (
								<div className="p-2 text-center">Sorry, none of your followed streams are playing a Jackbox game.</div>
							) : null}
							{player.followedStreams.map((stream) => (
								<button
									key={stream.userLogin}
									type="button"
									className="followedStream flex w-full cursor-pointer items-center gap-2 border-b border-border p-2 text-left hover:bg-accent"
									title={stream.title}
									data-stream-name={stream.userLogin}
									onClick={() => player.onPickStream(stream.userLogin)}
								>
									<span className="flex w-4/12 items-center gap-2 truncate text-left">
										<Avatar className="size-6">
											{stream.profileImageUrl ? <AvatarImage src={stream.profileImageUrl} alt="" /> : null}
											<AvatarFallback>{stream.userName.slice(0, 1)}</AvatarFallback>
										</Avatar>
										<span className="truncate font-bold">{stream.userName}</span>
									</span>
									<span className="min-w-0 flex-1 truncate text-left underline">{stream.gameName}</span>
									<span className="w-3/12 text-right">{formatViewerCount(stream.viewerCount)}</span>
								</button>
							))}
						</div>
					</ScrollArea>
					{player.followedStatus ? (
						<div id="followedStreamsListStatus" className="bg-accent p-2 text-center text-accent-foreground">
							{player.followedStatus}
						</div>
					) : (
						<div id="followedStreamsListStatus" className="hidden" />
					)}
				</div>
			</div>
		</div>
	)
}
