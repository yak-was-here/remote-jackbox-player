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

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: 'utf-8' },
			// The page shrinks to what is above the soft keyboard, instead of sliding up behind it.
			{ name: 'viewport', content: 'width=device-width, initial-scale=1, interactive-widget=resizes-content' },
			{ title: 'Remote Jackbox Player' },
			// Added to a home screen, the site opens without the browser bar.
			{ name: 'mobile-web-app-capable', content: 'yes' },
			{ name: 'apple-mobile-web-app-capable', content: 'yes' },
			{ name: 'apple-mobile-web-app-title', content: 'Jackbox Player' },
			{ name: 'description', content: description },
			{ property: 'og:url', content: PRODUCTION_ORIGIN },
			{ property: 'og:type', content: 'website' },
			{ property: 'og:title', content: 'Remote Jackbox Player' },
			{ property: 'og:description', content: description },
			{ property: 'og:image', content: '/remote-jackbox-player-screencap.jpg' },
			{ name: 'twitter:card', content: 'summary_large_image' },
			{ property: 'twitter:domain', content: 'remote-jackbox-player.yak-was-here.com' },
			{ property: 'twitter:url', content: PRODUCTION_ORIGIN },
			{ name: 'twitter:title', content: 'Remote Jackbox Player' },
			{ name: 'twitter:description', content: description },
			{ name: 'twitter:image', content: '/remote-jackbox-player-screencap.jpg' },
		],
		links: [
			{ rel: 'canonical', href: PRODUCTION_ORIGIN },
			{
				rel: 'icon',
				href: 'https://emojipedia-us.s3.dualstack.us-west-1.amazonaws.com/thumbs/240/google/241/video-game_1f3ae.png',
			},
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
		<main className="pane-background flex h-dvh w-screen flex-col items-center justify-center gap-4 px-6 text-center text-lg">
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
					<div className="bg-background pb-1">
						<h1 className="pt-4 text-center text-3xl font-bold">Uhhhhh...</h1>
						<p className="m-4 text-center">
							...yeah you're gonna need JavaScript to enjoy this. Please{' '}
							<a href="https://www.whatismybrowser.com/guides/how-to-enable-javascript/" target="_blank" rel="noopener noreferrer">
								enable JavaScript
							</a>{' '}
							so you don't miss out!
						</p>
					</div>
				</noscript>
				{children}
				<Scripts />
			</body>
		</html>
	)
}
