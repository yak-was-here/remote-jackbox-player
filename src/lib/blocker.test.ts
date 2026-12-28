import { describe, expect, it } from 'vitest'

import { BLOCKER_PROBE_URL, detectBlocker } from './blocker'

/** A fetch that fails for the addresses that `refuses` says it does. */
const network = (refuses: (url: string) => boolean): typeof fetch => {
	return async (input) => {
		if (refuses(String(input))) throw new TypeError('Failed to fetch')
		return new Response()
	}
}

describe('blocker detection', () => {
	it('finds a blocker when only the tracking address is refused', async () => {
		expect(await detectBlocker(network((url) => url === BLOCKER_PROBE_URL))).toBe(true)
	})

	it('finds none when the tracking address answers', async () => {
		expect(await detectBlocker(network(() => false))).toBe(false)
	})

	it('does not take being offline for a blocker', async () => {
		expect(await detectBlocker(network(() => true))).toBe(false)
	})
})
