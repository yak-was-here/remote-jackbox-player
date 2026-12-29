/**
 * Channels that Find never lists or picks, for anyone: not in the streams by game, not in followed
 * channels and not as a random stream. A link to one, pasted into the URL bar, still plays.
 *
 * To block a channel, add a line with its user ID, its login (the name in twitch.tv/<login>) or both.
 * Give both if you can: the ID keeps matching after a channel is renamed.
 */
export type BlockedStreamer = { reason: string } & ({ userId: string; login?: string } | { userId?: string; login: string })

export const BLOCKED_STREAMERS: readonly BlockedStreamer[] = [
	{ userId: '180833069', login: 'cpt_meticulous', reason: 'Runs re-runs all day.' },
]

export function isBlocked(stream: { user_id: string; user_login: string }, blocked: readonly BlockedStreamer[] = BLOCKED_STREAMERS): boolean {
	const login = stream.user_login.toLowerCase()
	return blocked.some((entry) => entry.userId === stream.user_id || entry.login?.toLowerCase() === login)
}
