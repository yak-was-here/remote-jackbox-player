import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

import { analyticsScripts } from './analytics'

describe('analyticsScripts', () => {
	it('adds nothing without a measurement id', () => {
		expect(analyticsScripts(undefined)).toEqual([])
		expect(analyticsScripts('')).toEqual([])
	})

	it('loads gtag for the given measurement id', () => {
		const [loader] = analyticsScripts('G-TEST123')
		expect(loader?.src).toBe('https://www.googletagmanager.com/gtag/js?id=G-TEST123')
	})

	it('configures the property once even if the script runs twice', () => {
		const [, config] = analyticsScripts('G-TEST123')
		const window: { dataLayer?: ArrayLike<unknown>[]; gtag?: unknown } = {}
		runInNewContext(config?.children ?? '', { window })
		runInNewContext(config?.children ?? '', { window })
		const calls = (window.dataLayer ?? []).map((call) => Array.from(call))
		expect(calls.filter(([name]) => name === 'config')).toEqual([['config', 'G-TEST123']])
		expect(calls).toHaveLength(2)
	})
})
