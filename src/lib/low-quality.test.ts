import { describe, expect, it } from 'vitest'

import { isLowQuality, LOW_QUALITY_CHANNELS } from './low-quality'

const channel = (user_id: string, user_login: string) => ({ user_id, user_login })

describe('low-quality channels', () => {
	it('matches by user ID or by login, whatever its case', () => {
		expect(isLowQuality(channel('180833069', 'renamed'))).toBe(true)
		expect(isLowQuality(channel('1', 'CPT_Meticulous'))).toBe(true)
		expect(isLowQuality(channel('1', 'coolname'))).toBe(false)
		expect(isLowQuality(channel('1', 'coolname'), [{ login: 'CoolName', reason: 'test' }])).toBe(true)
	})

	it('names each channel in a way that can match', () => {
		for (const entry of LOW_QUALITY_CHANNELS) {
			if (entry.userId !== undefined) expect(entry.userId).toMatch(/^\d+$/)
			if (entry.login !== undefined) expect(entry.login).toMatch(/^\w+$/)
		}
	})
})
