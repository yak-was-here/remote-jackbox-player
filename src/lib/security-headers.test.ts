import { describe, expect, it } from 'vitest'

import { config } from '../../vercel'
import { contentSecurityPolicy, securityHeaders } from './security-headers'

describe('security headers', () => {
	it('includes nosniff, referrer policy, permissions policy, and HSTS', () => {
		expect(securityHeaders['X-Content-Type-Options']).toBe('nosniff')
		expect(securityHeaders['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
		expect(securityHeaders['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains')
		expect(securityHeaders['X-Frame-Options']).toBe('DENY')
	})

	it('denies unused features and delegates wake lock, autoplay, and fullscreen to Jackbox and Twitch', () => {
		const policy = securityHeaders['Permissions-Policy']
		for (const feature of ['accelerometer', 'camera', 'geolocation', 'gyroscope', 'microphone', 'payment', 'usb']) {
			expect(policy).toContain(`${feature}=()`)
		}
		for (const feature of ['autoplay', 'fullscreen', 'screen-wake-lock']) {
			const directive = policy.match(new RegExp(`${feature}=\\([^)]*\\)`))?.[0]
			expect(directive).toContain('self')
			expect(directive).toContain('https://jackbox.tv')
			expect(directive).toContain('https://jackbox.fun')
			expect(directive).toContain('https://jackbox.ru')
			expect(directive).toContain('https://embed.twitch.tv')
			expect(directive).toContain('https://player.twitch.tv')
		}
	})

	it('builds a CSP that nonces scripts and names the hosts the app loads', () => {
		const csp = contentSecurityPolicy('testnonce')
		expect(csp).toContain("default-src 'self'")
		expect(csp).toContain("object-src 'none'")
		expect(csp).toContain("frame-ancestors 'none'")
		expect(csp).toContain("base-uri 'self'")
		expect(csp).not.toContain('unsafe-eval')

		const scriptSrc = csp.match(/script-src[^;]*/)?.[0]
		expect(scriptSrc).toBe("script-src 'self' 'nonce-testnonce' https://www.googletagmanager.com https://embed.twitch.tv")
		expect(scriptSrc).not.toContain('unsafe-inline')

		expect(csp).toContain("style-src 'self' 'unsafe-inline'")
		expect(csp).toContain('https://id.twitch.tv')
		expect(csp).toContain('https://api.twitch.tv')
		expect(csp).toContain('https://jackbox.tv')
		expect(csp).toContain('https://jackbox.fun')
		expect(csp).toContain('https://jackbox.ru')
		expect(csp).toContain('https://player.twitch.tv')
		expect(csp).toContain('https://www.googletagmanager.com')
		expect(csp).toContain('https://www.google-analytics.com')
		expect(csp).toContain('https://static-cdn.jtvnw.net')
		expect(csp).toContain('https:')
	})

	it('sends the static headers on every Vercel path', () => {
		expect(config.headers).toHaveLength(1)
		expect(config.headers?.[0]?.source).toBe('/(.*)')
		const headers = Object.fromEntries((config.headers?.[0]?.headers ?? []).map((header) => [header.key, header.value]))
		expect(headers).toEqual(securityHeaders)
		expect(headers['Content-Security-Policy']).toBeUndefined()
	})
})
