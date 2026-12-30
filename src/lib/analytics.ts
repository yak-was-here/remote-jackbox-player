/** Google Analytics tags for the document head. Without a measurement ID there are none, so nothing is counted. */
export function analyticsScripts(measurementId: string | undefined) {
	if (!measurementId) return []
	return [
		{ src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`, async: true },
		{
			// The router adds this script a second time in the browser when it carries a CSP nonce.
			// The guard keeps the visit from being counted twice.
			children: `if(!window.gtag){window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments);};window.gtag('js',new Date());window.gtag('config',${JSON.stringify(measurementId)});}`,
		},
	]
}

/** How a stream was joined: picked in Find, picked at random, typed or pasted, or opened from a link. */
export type JoinMethod = 'list' | 'random' | 'address' | 'link'

/** Counts something a person did. Does nothing when analytics is off. Events name no channel, only the action. */
export function trackEvent(name: 'find_open' | 'stream_join' | 'twitch_connect', params: { method?: JoinMethod } = {}) {
	;(globalThis as { gtag?: (...args: unknown[]) => void }).gtag?.('event', name, params)
}
