import { CircleHelp } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useI18n } from '@/i18n/provider'

/** The logo and name over a dialog's own title. */
export function BrandHeader({ title, description }: { title: string; description: string }) {
	return (
		<DialogHeader className="flex-row items-center gap-2 pr-14">
			<img src="/icons/icon.svg" alt="" width={36} height={36} className="shrink-0" />
			<div className="flex min-w-0 flex-col gap-1">
				<p className="font-heading text-base leading-none font-bold">Remote Jackbox Player</p>
				<DialogTitle className="text-sm font-normal text-muted-foreground">{title}</DialogTitle>
			</div>
			<DialogDescription className="sr-only">{description}</DialogDescription>
		</DialogHeader>
	)
}

/** Sits beside the close button. Put it last, so that it is not what takes focus when the dialog opens. */
export function HowToCorner({ onClick }: { onClick: () => void }) {
	const { t } = useI18n()
	const label = t('menu.howTo')

	return (
		<Button type="button" variant="ghost" size="icon-sm" className="howToCorner absolute top-2 right-10" aria-label={label} title={label} onClick={onClick}>
			<CircleHelp />
		</Button>
	)
}
