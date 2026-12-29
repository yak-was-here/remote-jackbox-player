import * as React from 'react'
import { ScrollArea as ScrollAreaPrimitive } from 'radix-ui'

import { cn } from '@/lib/utils'

/**
 * A vertical scroller whose bar stays in view while there is more to see. Phones hide their own bars
 * until a finger is already scrolling, so this draws one. It never scrolls sideways.
 */
function ScrollArea({
	className,
	children,
	trackClassName,
	thumbClassName,
	ref,
	...props
}: React.ComponentProps<'div'> & { trackClassName?: string; thumbClassName?: string }) {
	return (
		<ScrollAreaPrimitive.Root data-slot="scroll-area" type="auto" className="relative flex min-h-0 flex-col">
			{/* Radix lays the content out as a table, which grows as wide as its longest line. */}
			<ScrollAreaPrimitive.Viewport ref={ref} data-slot="scroll-area-viewport" className="min-h-0 w-full outline-none [&>div]:!block" {...props}>
				<div className={cn('flex flex-col gap-4', className)}>{children}</div>
			</ScrollAreaPrimitive.Viewport>
			<ScrollAreaPrimitive.Scrollbar
				data-slot="scroll-area-scrollbar"
				orientation="vertical"
				className={cn('absolute top-0 right-0.5 bottom-0 flex w-2 touch-none rounded-full bg-foreground/10 select-none', trackClassName)}
			>
				<ScrollAreaPrimitive.Thumb data-slot="scroll-area-thumb" className={cn('relative flex-1 rounded-full bg-primary/70', thumbClassName)} />
			</ScrollAreaPrimitive.Scrollbar>
		</ScrollAreaPrimitive.Root>
	)
}

export { ScrollArea }
