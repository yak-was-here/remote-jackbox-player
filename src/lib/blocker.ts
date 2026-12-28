// Ad and tracker blockers, Brave Shields among them, also get in the way of signing in to Twitch inside the
// stream pane. A page cannot see into that frame, so this looks for a blocker instead.

/** A Google Analytics address that records nothing when asked for like this. Blockers refuse it. */
export const BLOCKER_PROBE_URL = 'https://www.google-analytics.com/g/collect'

/** Somewhere blockers leave alone, to tell a blocker from being offline. */
export const REACHABLE_URL = 'https://id.twitch.tv/oauth2/validate'

export async function detectBlocker(fetchImpl: typeof fetch = fetch): Promise<boolean> {
	const reaches = (url: string) =>
		fetchImpl(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }).then(
			() => true,
			() => false,
		)
	if (await reaches(BLOCKER_PROBE_URL)) return false
	return reaches(REACHABLE_URL)
}
