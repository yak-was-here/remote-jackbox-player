import { HeadContent, Scripts, createRootRouteWithContext, useRouter } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import type { Locale } from '@/i18n/locales'
import { en } from '@/i18n/messages/en'
import { I18nProvider, useI18n } from '@/i18n/provider'

import appCss from '../input.css?url'
import { analyticsScripts } from '../lib/analytics'
import { consumeOauthCallbackScript } from '../lib/twitch'

// The head stays English whatever the page's language: there is one address to index and share.
const description = en['howTo.summary']

// SEO only. The player never navigates here. In-app links, copied share URLs, and the Twitch redirect use the current origin.
const PRODUCTION_ORIGIN = 'https://remote-jackbox-player.yak-was-here.com'
// Sites that show a shared link need the picture's full address.
const SHARE_IMAGE = `${PRODUCTION_ORIGIN}/share.png`
const SHARE_IMAGE_ALT = 'Remote Jackbox Player, with its jack logo'

export const Route = createRootRouteWithContext<{ locale: Locale }>()({
	head: () => ({
		meta: [
			{ charSet: 'utf-8' },
			{ name: 'viewport', content: 'width=device-width, initial-scale=1' },
			{ title: 'Remote Jackbox Player' },
			// Added to a home screen, the site opens without the browser bar.
			{ name: 'mobile-web-app-capable', content: 'yes' },
			{ name: 'apple-mobile-web-app-capable', content: 'yes' },
			{ name: 'apple-mobile-web-app-title', content: 'Jackbox Player' },
			{ name: 'description', content: description },
			{ property: 'og:url', content: PRODUCTION_ORIGIN },
			{ property: 'og:type', content: 'website' },
			{ property: 'og:site_name', content: 'Remote Jackbox Player' },
			{ property: 'og:title', content: 'Remote Jackbox Player' },
			{ property: 'og:description', content: description },
			{ property: 'og:image', content: SHARE_IMAGE },
			{ property: 'og:image:type', content: 'image/png' },
			{ property: 'og:image:width', content: '1200' },
			{ property: 'og:image:height', content: '630' },
			{ property: 'og:image:alt', content: SHARE_IMAGE_ALT },
			{ name: 'twitter:card', content: 'summary_large_image' },
			{ property: 'twitter:domain', content: 'remote-jackbox-player.yak-was-here.com' },
			{ property: 'twitter:url', content: PRODUCTION_ORIGIN },
			{ name: 'twitter:title', content: 'Remote Jackbox Player' },
			{ name: 'twitter:description', content: description },
			{ name: 'twitter:image', content: SHARE_IMAGE },
			{ name: 'twitter:image:alt', content: SHARE_IMAGE_ALT },
		],
		links: [
			{ rel: 'canonical', href: PRODUCTION_ORIGIN },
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
	}),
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
	return (
		<html lang={locale}>
			<head>
				<script nonce={nonce} dangerouslySetInnerHTML={{ __html: consumeOauthCallbackScript }} />
				{/* What the browser renders in first, to match what the server sent. */}
				<meta name="rjp-locale" content={locale} />
				<HeadContent />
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
