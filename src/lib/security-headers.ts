/**
 * Security headers for every response. The same values are copied as static
 * literals in vercel.ts (Vercel does not evaluate a computed header list) and
 * the document response sets them again so `npm start` matches. The document's
 * Content-Security-Policy is set per request with a nonce, because TanStack
 * Start's hydration payload is a different inline script each time and a
 * static hash or a second static CSP would not match it.
 *
 * Cross-origin iframes (Jackbox, Twitch) run under their own CSP. This policy
 * only has to allow the parent page to load them and the resources the parent
 * itself requests.
 */

export const securityHeaders: Record<string, string> = {
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Permissions-Policy': [
		'accelerometer=()',
		'autoplay=(self "https://jackbox.tv" "https://jackbox.fun" "https://jackbox.ru" "https://embed.twitch.tv" "https://player.twitch.tv")',
		'camera=()',
		'fullscreen=(self "https://jackbox.tv" "https://jackbox.fun" "https://jackbox.ru" "https://embed.twitch.tv" "https://player.twitch.tv")',
		'geolocation=()',
		'gyroscope=()',
		'microphone=()',
		'payment=()',
		'screen-wake-lock=(self "https://jackbox.tv" "https://jackbox.fun" "https://jackbox.ru" "https://embed.twitch.tv" "https://player.twitch.tv")',
		'usb=()',
	].join(', '),
	'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
	'X-Frame-Options': 'DENY',
}

export function createCspNonce(): string {
	return globalThis.crypto.randomUUID()
}

export function contentSecurityPolicy(nonce: string): string {
	return [
		"default-src 'self'",
		// Nonce covers the hydration, scroll-restoration, OAuth, and gtag inline scripts.
		// 'unsafe-inline' is ignored when a nonce is present, and 'unsafe-eval' is not required.
		`script-src 'self' 'nonce-${nonce}' https://www.googletagmanager.com https://embed.twitch.tv`,
		// Radix dialogs and menus inject <style> tags, and the player sets style attributes
		// (pane height, bar opacity). Those cannot take a nonce. Matches the main site.
		"style-src 'self' 'unsafe-inline'",
		`img-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://static-cdn.jtvnw.net`,
		"font-src 'self'",
		"connect-src 'self' https://id.twitch.tv https://api.twitch.tv https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
		// https: keeps the pasted non-Twitch stream iframe working. Jackbox and Twitch
		// are named so the allowlist stays obvious. Their subresources stay inside the frame.
		"frame-src 'self' https://jackbox.tv https://jackbox.fun https://jackbox.ru https://embed.twitch.tv https://player.twitch.tv https://www.twitch.tv https://k.twitchcdn.net https:",
		"frame-ancestors 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"object-src 'none'",
	].join('; ')
}

export function responseSecurityHeaders(nonce: string): Record<string, string> {
	return {
		...securityHeaders,
		'Content-Security-Policy': contentSecurityPolicy(nonce),
	}
}
