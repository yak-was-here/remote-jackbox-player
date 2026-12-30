import { HeadContent, Scripts, createRootRouteWithContext, useRouter, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/i18n/locales'
import { MESSAGES } from '@/i18n/messages'
import { I18nProvider, useI18n } from '@/i18n/provider'
import { OG_LOCALES, shareAddresses, shareLocale, sharePicture } from '@/i18n/share'

import appCss from '../input.css?url'
import { analyticsScripts } from '../lib/analytics'
import { consumeOauthCallbackScript } from '../lib/twitch'

// SEO only. The player never navigates here. In-app links, copied share URLs, and the Twitch redirect use the current origin.
const PRODUCTION_ORIGIN = 'https://remote-jackbox-player.yak-was-here.com'
const SITE_ORIGIN = import.meta.env.VITE_PREVIEW_ORIGIN || PRODUCTION_ORIGIN

const linkedLocale = (search: unknown) => shareLocale((search as { lang?: unknown }).lang)

export const Route = createRootRouteWithContext<{ locale: Locale }>()({
	// The head is English unless the address names a language. The visitor's own setting and device do not change it,
	// so that one address always makes the same share card and search result.
	head: ({ match }) => {
		const lang = linkedLocale(match.search)
		const locale = lang ?? DEFAULT_LOCALE
		const description = MESSAGES[locale]['howTo.summary']
		const imageAlt = MESSAGES[locale]['share.imageAlt']
		const { canonical, card } = shareAddresses(SITE_ORIGIN, lang, (match.search as { streamURL?: unknown }).streamURL)
		// Sites that show a shared link need the picture's full address.
		const image = `${SITE_ORIGIN}${sharePicture(locale)}`

		return {
			meta: [
				{ charSet: 'utf-8' },
				{ name: 'viewport', content: 'width=device-width, initial-scale=1' },
				// The browser's own bar, in the teal at the top of the app. Same as the manifest.
				{ name: 'theme-color', content: '#134e4a' },
				{ title: 'Remote Jackbox Player' },
				// Added to a home screen, the site opens without the browser bar.
				{ name: 'mobile-web-app-capable', content: 'yes' },
				{ name: 'apple-mobile-web-app-capable', content: 'yes' },
				{ name: 'apple-mobile-web-app-title', content: 'Jackbox Player' },
				{ name: 'description', content: description },
				{ property: 'og:url', content: card },
				{ property: 'og:type', content: 'website' },
				{ property: 'og:site_name', content: 'Remote Jackbox Player' },
				{ property: 'og:title', content: 'Remote Jackbox Player' },
				{ property: 'og:description', content: description },
				{ property: 'og:image', content: image },
				{ property: 'og:image:type', content: 'image/png' },
				{ property: 'og:image:width', content: '1200' },
				{ property: 'og:image:height', content: '630' },
				{ property: 'og:image:alt', content: imageAlt },
				{ name: 'twitter:card', content: 'summary_large_image' },
				{ property: 'twitter:domain', content: new URL(SITE_ORIGIN).host },
				{ property: 'twitter:url', content: card },
				{ name: 'twitter:title', content: 'Remote Jackbox Player' },
				{ name: 'twitter:description', content: description },
				{ name: 'twitter:image', content: image },
				{ name: 'twitter:image:alt', content: imageAlt },
			],
			links: [
				{ rel: 'canonical', href: canonical },
				// Browsers that cannot draw the SVG take the PNG.
				{ rel: 'icon', href: '/icons/icon-32.png', type: 'image/png', sizes: '32x32' },
				{ rel: 'icon', href: '/icons/icon.svg', type: 'image/svg+xml' },
				// Sent with cookies so it loads on a preview behind Vercel's sign-in.
				{ rel: 'manifest', href: '/manifest.webmanifest', crossOrigin: 'use-credentials' },
				{ rel: 'apple-touch-icon', href: '/icons/icon-180.png' },
				{ rel: 'stylesheet', href: appCss },
			],
			// The ID is set only for Production in Vercel, so previews, local runs and CI are not counted.
			scripts: analyticsScripts(import.meta.env.VITE_GA_MEASUREMENT_ID),
		}
	},
	shellComponent: RootDocument,
	notFoundComponent: NotFound,
})

function NotFound() {
	const { t } = useI18n()

	return (
		<main className="how-to-pane flex h-dvh w-screen flex-col items-center justify-center gap-4 px-6 text-center text-lg">
			<h1 className="text-3xl font-bold">{t('notFound.title')}</h1>
			<p>{t('notFound.body')}</p>
			<Button asChild variant="secondary" className="rounded-full">
				<a href="/">{t('notFound.home')}</a>
			</Button>
		</main>
	)
}

function NoScript() {
	const { t, rich } = useI18n()

	return (
		<noscript>
			<h1 className="pt-4 text-center text-3xl font-bold">{t('noScript.title')}</h1>
			<p className="m-4 text-center">
				{rich('noScript.body', {
					link: (text) => (
						<a href="https://www.whatismybrowser.com/guides/how-to-enable-javascript/" target="_blank" rel="noopener noreferrer">
							{text}
						</a>
					),
				})}
			</p>
		</noscript>
	)
}

function RootDocument({ children }: { children: ReactNode }) {
	const router = useRouter()
	const nonce = router.options.ssr?.nonce
	const { locale } = router.options.context
	const cardLocale = useRouterState({ select: (state) => linkedLocale(state.location.search) ?? DEFAULT_LOCALE })
	return (
		<html lang={locale}>
			<head>
				<script nonce={nonce} dangerouslySetInnerHTML={{ __html: consumeOauthCallbackScript }} />
				{/* What the browser renders in first, to match what the server sent. */}
				<meta name="rjp-locale" content={locale} />
				<HeadContent />
				{/* Here because HeadContent keeps only one tag of each property. */}
				<meta property="og:locale" content={OG_LOCALES[cardLocale]} />
				{LOCALES.filter((other) => other !== cardLocale).map((other) => (
					<meta key={other} property="og:locale:alternate" content={OG_LOCALES[other]} />
				))}
			</head>
			<body>
				<I18nProvider initialLocale={locale}>
					<NoScript />
					{children}
				</I18nProvider>
				<Scripts />
			</body>
		</html>
	)
}
