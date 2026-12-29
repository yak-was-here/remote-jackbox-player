import { describe, expect, it } from 'vitest'

import { pageSizeFor } from './paging'

describe('pageSizeFor', () => {
	it.each([
		[290, 2],
		[568, 2],
		[720, 3],
		[760, 4],
		[844, 5],
		[1440, 5],
	])('on a screen %d high shows %d streams', (height, size) => {
		expect(pageSizeFor(height)).toBe(size)
	})
})
