import { describe, expect, it } from 'vitest'

import { clampChat, clampSplit } from './split'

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

describe('chat divider', () => {
	it('keeps both a smallest width when side by side', () => {
		expect(clampChat(300, 800, true, 800)).toBe(300 / 800)
		expect(clampChat(0, 800, true, 800)).toBe(160 / 800)
		expect(clampChat(800, 800, true, 800)).toBe((800 - 300 - 16) / 800)
	})

	it('never makes the video below it taller than 16:9, or shorter than 150px', () => {
		const natural = (400 * 9) / 16
		expect(clampChat(0, 800, false, 400)).toBe((800 - 16 - natural) / 800)
		expect(clampChat(800, 800, false, 400)).toBe((800 - 16 - 150) / 800)
	})

	it('gives nothing before the space is measured', () => {
		expect(clampChat(100, 0, true, 0)).toBe(0)
	})
})
