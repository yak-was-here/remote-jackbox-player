import { Link, X } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Field, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'

import type { PlayerController } from './use-player'

export function StreamBar({ player }: { player: PlayerController }) {
	const { t } = useI18n()

	return (
		<div
			id="streamURLBar"
			className={cn(
				'pointer-events-auto absolute top-0 left-0 z-50 w-full text-2xl transition-transform duration-1000',
				player.barOpen ? 'translate-y-0' : '-translate-y-full',
			)}
			onMouseEnter={player.stopPeek}
		>
			<div id="streamURLBarControls" className="flex min-h-10 w-full items-stretch" role="navigation">
				<form id="streamURLForm" className="min-w-0 flex-1" autoComplete="off" onSubmit={player.onSubmit}>
					<Field className="gap-0">
						<FieldLabel htmlFor="streamURL" className="sr-only">
							{t('bar.urlLabel')}
						</FieldLabel>
						{/* No focus outline: with the field against the screen edges, only a stray line under it would show. */}
						<InputGroup className="h-10 rounded-none border-0 bg-input shadow-none has-[[data-slot=input-group-control]:focus-visible]:ring-0">
							<InputGroupInput
								ref={player.inputRef}
								id="streamURL"
								type="url"
								name="streamURL"
								placeholder={t('bar.urlPlaceholder')}
								pattern="https://.*"
								title={t('bar.urlPlaceholder')}
								required
								value={player.draft}
								className="h-10 rounded-none border-0 bg-transparent text-center text-base placeholder:text-muted-foreground/60"
								onChange={(event) => player.onDraftChange(event.target.value, /^insertFrom(Paste|Drop)/.test((event.nativeEvent as InputEvent).inputType ?? ''))}
								onFocus={player.onDraftFocus}
								onBlur={player.onDraftBlur}
							/>
							<InputGroupAddon align="inline-end" className="gap-0 p-0 has-[>button]:mr-0">
								{player.draft !== '' ? (
									<InputGroupButton
										id="clearStreamButton"
										type="button"
										size="icon-sm"
										className="size-10 rounded-none"
										aria-label={t('bar.clear')}
										title={t('bar.clearShort')}
										onMouseDown={(event) => event.preventDefault()}
										onClick={player.onClear}
									>
										<X />
									</InputGroupButton>
								) : null}
								<InputGroupButton
									id="shareButton"
									type="button"
									variant="control"
									size="icon-sm"
									className="player-control size-10 rounded-none rounded-r"
									aria-label={t('bar.share')}
									onClick={() => void player.onShare()}
								>
									<Link />
								</InputGroupButton>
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
					{t('bar.copied')}
				</div>
			</div>
			{/* Hangs below the bar without adding to its height, so it slides exactly as far as the panes move. */}
			<div className={cn('absolute inset-x-0 top-full', !player.barOpen && 'invisible')}>
				{player.statusMessage ? (
					<Alert>
						<AlertDescription>{t(player.statusMessage)}</AlertDescription>
					</Alert>
				) : null}
			</div>
		</div>
	)
}
