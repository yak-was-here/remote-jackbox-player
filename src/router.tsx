import { createRouter } from '@tanstack/react-router'
import { createServerOnlyFn } from '@tanstack/react-start'

import { DEFAULT_LOCALE, isLocale, LANGUAGE_COOKIE, localeFromRequest, type Locale } from './i18n/locales'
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

const requestLocale = createServerOnlyFn(async (): Promise<Locale> => {
	try {
		const { getCookie, getRequestHeader, setResponseHeader } = await import('@tanstack/react-start/server')
		// Only matters if a cache in front ever stores the page. Vercel does not.
		setResponseHeader('Vary', 'Accept-Language, Cookie')
		return localeFromRequest(getCookie(LANGUAGE_COOKIE), getRequestHeader('accept-language'))
	} catch {
		return DEFAULT_LOCALE
	}
})

/** The language to render in. The browser reads the one the server used, so both render alike. */
async function resolveLocale(): Promise<Locale> {
	if (import.meta.env.SSR) return requestLocale()
	// Not <html lang>, which page translators rewrite.
	const value = document.querySelector('meta[name="rjp-locale"]')?.getAttribute('content')
	return isLocale(value) ? value : DEFAULT_LOCALE
}

export async function getRouter() {
	const nonce = resolveNonce()
	if (import.meta.env.SSR) await applyDocumentSecurityHeaders(nonce)

	const locale = await resolveLocale()
	const router = createRouter({
		routeTree,
		scrollRestoration: true,
		ssr: { nonce },
		context: { locale },
	})

	return router
}

declare module '@tanstack/react-router' {
	interface Register {
		router: Awaited<ReturnType<typeof getRouter>>
	}
}
