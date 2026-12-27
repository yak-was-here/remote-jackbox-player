import type { ViewId } from './storage'

export type SwapVisibility = 'always' | 'small' | 'never'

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
				playerClass: 'flex flex-col md:flex-row',
				streamClass: 'relative h-1/2 w-full md:h-full md:w-1/2',
				gameClass: 'relative h-1/2 w-full md:h-full md:w-1/2',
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
		case 'default':
			return {
				playerClass: 'flex overflow-hidden lg:flex-row',
				streamClass: 'relative h-full w-full lg:w-1/2',
				gameClass: 'relative hidden h-full w-full lg:block lg:w-1/2',
				swapVisibility: 'small',
			}
	}
}

export function toggleStreamInFront(streamInFront: boolean): boolean {
	return !streamInFront
}
