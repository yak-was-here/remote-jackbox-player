import { createRouter } from '@tanstack/react-router'
import { createServerOnlyFn } from '@tanstack/react-start'

import { contentSecurityPolicy, createCspNonce, securityHeaders } from './lib/security-headers'
import { routeTree } from './routeTree.gen'

function resolveNonce(): string {
	if (typeof document === 'undefined') return createCspNonce()
	return document.querySelector('meta[property="csp-nonce"]')?.getAttribute('content') ?? createCspNonce()
}

const applyDocumentSecurityHeaders = createServerOnlyFn(async (nonce: string) => {
	if (!import.meta.env.PROD) return
	const { setResponseHeader } = await import('@tanstack/react-start/server')
	for (const [name, value] of Object.entries(securityHeaders)) {
		setResponseHeader(name, value)
	}
	setResponseHeader('Content-Security-Policy', contentSecurityPolicy(nonce))
})

export async function getRouter() {
	const nonce = resolveNonce()
	if (import.meta.env.SSR) await applyDocumentSecurityHeaders(nonce)

	const router = createRouter({
		routeTree,
		scrollRestoration: true,
		ssr: { nonce },
	})

	return router
}

declare module '@tanstack/react-router' {
	interface Register {
		router: Awaited<ReturnType<typeof getRouter>>
	}
}
