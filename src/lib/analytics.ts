/** Google Analytics tags for the document head. Without a measurement ID there are none, so nothing is counted. */
export function analyticsScripts(measurementId: string | undefined) {
	if (!measurementId) return []
	return [
		{ src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`, async: true },
		{
			children: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(measurementId)});`,
		},
	]
}
