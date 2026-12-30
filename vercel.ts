import type { VercelConfig } from '@vercel/config/v1'

// Nitro's Vite plugin applies the Vercel preset when this project builds on
// Vercel. Pinning the framework here keeps detection on the TanStack Start
// preset without changing dashboard domains or project settings.
//
// These values are static literals because Vercel validates vercel.ts without
// running computed header lists. Keep them equal to securityHeaders in
// src/lib/security-headers.ts (the unit test checks that).
// Content-Security-Policy is not here. The document response sets it per
// request so the nonce matches that response's inline scripts.
export const config: VercelConfig = {
	framework: 'tanstack-start',
	buildCommand: 'npm run build',
	headers: [
		{
			source: '/(.*)',
			headers: [
				{ key: 'X-Content-Type-Options', value: 'nosniff' },
				{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
				{
					key: 'Permissions-Policy',
					value: 'accelerometer=(), autoplay=(self "https://jackbox.tv" "https://jackbox.fun" "https://jackbox.ru" "https://embed.twitch.tv" "https://player.twitch.tv"), camera=(), fullscreen=(self "https://jackbox.tv" "https://jackbox.fun" "https://jackbox.ru" "https://embed.twitch.tv" "https://player.twitch.tv"), geolocation=(), gyroscope=(), microphone=(), payment=(), screen-wake-lock=(self "https://jackbox.tv" "https://jackbox.fun" "https://jackbox.ru" "https://embed.twitch.tv" "https://player.twitch.tv"), usb=()',
				},
				{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
				{ key: 'X-Frame-Options', value: 'DENY' },
			],
		},
	],
}
