import type { VercelConfig } from '@vercel/config/v1'

import { securityHeaders } from './src/lib/security-headers'

// Nitro's Vite plugin applies the Vercel preset when this project builds on
// Vercel. Pinning the framework here keeps detection on the TanStack Start
// preset without changing dashboard domains or project settings.
//
// Content-Security-Policy is not in this list. The document response sets it
// per request so the nonce matches that response's inline scripts.
export const config: VercelConfig = {
	framework: 'tanstack-start',
	buildCommand: 'npm run build',
	headers: [
		{
			source: '/(.*)',
			headers: Object.entries(securityHeaders).map(([key, value]) => ({ key, value })),
		},
	],
}
