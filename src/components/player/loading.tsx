import { LoaderCircle } from 'lucide-react'

import { useI18n } from '@/i18n/provider'

/**
 * Sits behind a pane's frame, so it is seen only while the frame has nothing to show yet.
 * Hidden from screen readers, as it stays there after the frame has loaded.
 */
export function Loading() {
	const { t } = useI18n()

	return (
		<div aria-hidden="true" className="pane-loading pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 text-lg">
			<LoaderCircle className="size-10 animate-spin motion-reduce:animate-none" />
			{t('common.loading')}
		</div>
	)
}
