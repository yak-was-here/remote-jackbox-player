import { HeadContent, Scripts, createRootRoute, useRouter } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'

import appCss from '../input.css?url'
import { analyticsScripts } from '../lib/analytics'
import { consumeOauthCallbackScript } from '../lib/twitch'

const description =
	"Easily find someone streaming Jackbox games and join in all from the same website. Get into a stream with under 8 viewers, where you are more likely to get a seat."

// SEO only. The player never navigates here. In-app links, copied share URLs, and the Twitch redirect use the current origin.
const PRODUCTION_ORIGIN = 'https://remote-jackbox-player.yak-was-here.com'
// Sites that show a shared link need the picture's full address.
const SHARE_IMAGE = `${PRODUCTION_ORIGIN}/share.png`
const SHARE_IMAGE_ALT = 'Remote Jackbox Player, with its jack logo'

export const Route = createRootRoute({
	head: () => ({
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
	return (
		<main className="how-to-pane flex h-dvh w-screen flex-col items-center justify-center gap-4 px-6 text-center text-lg">
			<h1 className="text-3xl font-bold">Page not found</h1>
			<p>That page is not part of Remote Jackbox Player.</p>
			<Button asChild variant="secondary" className="rounded-full">
				<a href="/">Back home</a>
			</Button>
		</main>
	)
}

function RootDocument({ children }: { children: ReactNode }) {
	const nonce = useRouter().options.ssr?.nonce
	return (
		<html lang="en">
			<head>
				<script nonce={nonce} dangerouslySetInnerHTML={{ __html: consumeOauthCallbackScript }} />
				<HeadContent />
			</head>
			<body>
				<noscript>
					<h1 className="pt-4 text-center text-3xl font-bold">Uhhhhh...</h1>
					<p className="m-4 text-center">
						...yeah you're gonna need JavaScript to enjoy this. Please{' '}
						<a href="https://www.whatismybrowser.com/guides/how-to-enable-javascript/" target="_blank" rel="noopener noreferrer">
							enable JavaScript
						</a>{' '}
						so you don't miss out!
					</p>
				</noscript>
				{children}
				<Scripts />
			</body>
		</html>
	)
}
