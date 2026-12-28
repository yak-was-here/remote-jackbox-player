import type { ViewId } from './storage'

export type SwapVisibility = 'always' | 'never'

/** A narrow screen, or a short touch screen (a phone held sideways). */
export const PHONE_QUERY = '(max-width: 599px), (max-height: 599px) and (pointer: coarse)'

/** The view used until one is picked. */
export function startingView(phone: boolean): ViewId {
	return phone ? 'swap' : 'split'
}

export interface ViewLayout {
	playerClass: string
	streamClass: string
	gameClass: string
	swapVisibility: SwapVisibility
}

export function layoutForView(view: ViewId, streamInFront: boolean): ViewLayout {
	switch (view) {
		case 'split':
			return {
				// input.css turns this to a row when the screen is wider than tall.
				playerClass: 'flex flex-col',
				// input.css sizes these from the divider.
				streamClass: 'relative w-full',
				gameClass: 'relative w-full',
				swapVisibility: 'never',
			}
		case 'swap':
			return {
				playerClass: '',
				streamClass: streamInFront ? 'absolute z-20 size-full' : 'absolute z-10 size-full',
				gameClass: streamInFront ? 'absolute z-10 size-full' : 'absolute z-20 size-full',
				swapVisibility: 'always',
			}
		case 'scroll':
			return {
				playerClass: 'snap-y snap-mandatory overflow-y-auto overscroll-contain',
				streamClass: 'relative h-full w-full snap-start snap-always',
				gameClass: 'relative h-full w-full snap-start snap-always',
				swapVisibility: 'always',
			}
		case 'swipe':
			return {
				playerClass: 'flex snap-x snap-mandatory flex-nowrap overflow-x-auto overscroll-contain',
				streamClass: 'relative h-full w-full shrink-0 snap-start snap-always',
				gameClass: 'relative h-full w-full shrink-0 snap-start snap-always',
				swapVisibility: 'always',
			}
	}
}

export function toggleStreamInFront(streamInFront: boolean): boolean {
	return !streamInFront
}
