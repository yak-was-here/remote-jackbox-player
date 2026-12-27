import { describe, expect, it } from 'vitest'

import { layoutForView, startingView } from './views'

describe('view layouts', () => {
	it('lets scroll view move between two full-height panes', () => {
		const layout = layoutForView('scroll', true)
		expect(layout.playerClass).toContain('overflow-y-auto')
		expect(layout.streamClass).toContain('h-full')
		expect(layout.gameClass).toContain('h-full')
	})

	it('settles scroll and swipe views on one whole pane, with a button to reach the other', () => {
		for (const [view, snap] of [['scroll', 'snap-y'], ['swipe', 'snap-x']] as const) {
			const layout = layoutForView(view, true)
			expect(layout.playerClass).toContain(snap)
			expect(layout.streamClass).toContain('snap-start')
			expect(layout.gameClass).toContain('snap-start')
			expect(layout.swapVisibility).toBe('always')
		}
	})

	it('starts phones in swap view and larger screens in split view', () => {
		expect(startingView(true)).toBe('swap')
		expect(startingView(false)).toBe('split')
	})

	it('shows the swap control in swap view and not in split view', () => {
		expect(layoutForView('swap', true).swapVisibility).toBe('always')
		expect(layoutForView('split', true).swapVisibility).toBe('never')
	})

	it('stacks split view on an upright screen and sits side by side on a wide one', () => {
		const layout = layoutForView('split', true)
		expect(layout.playerClass).toContain('flex-col')
		expect(layout.playerClass).toContain('landscape:flex-row')
		expect(layout.streamClass).toContain('h-1/2')
		expect(layout.streamClass).toContain('w-full')
		expect(layout.streamClass).toContain('landscape:w-1/2')
		expect(layout.gameClass).toContain('landscape:h-full')
		expect(layout.gameClass).toContain('landscape:w-1/2')
	})

	it('puts the stream pane in front until the panes swap', () => {
		expect(layoutForView('swap', true).streamClass).toContain('z-20')
		expect(layoutForView('swap', false).streamClass).toContain('z-10')
		expect(layoutForView('swap', false).gameClass).toContain('z-20')
	})
})
