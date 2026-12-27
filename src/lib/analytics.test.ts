import { describe, expect, it } from 'vitest'

import { analyticsScripts } from './analytics'

describe('analyticsScripts', () => {
	it('adds nothing without a measurement id', () => {
		expect(analyticsScripts(undefined)).toEqual([])
		expect(analyticsScripts('')).toEqual([])
	})

	it('loads gtag for the given measurement id', () => {
		const [loader, config] = analyticsScripts('G-TEST123')
		expect(loader?.src).toBe('https://www.googletagmanager.com/gtag/js?id=G-TEST123')
		expect(config?.children).toContain(`gtag('config',"G-TEST123")`)
	})
})
