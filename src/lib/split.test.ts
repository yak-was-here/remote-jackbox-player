import { describe, expect, it } from 'vitest'

import { clampSplit } from './split'

describe('split divider', () => {
	it('follows the pointer in the middle', () => {
		expect(clampSplit(300, 800)).toBe(300 / 800)
	})

	it('never takes either pane below 200px', () => {
		expect(clampSplit(0, 800)).toBe(200 / 800)
		expect(clampSplit(800, 800)).toBe((800 - 200 - 12) / 800)
	})

	it('falls back to halves before the space is measured', () => {
		expect(clampSplit(100, 0)).toBe(0.5)
	})
})
