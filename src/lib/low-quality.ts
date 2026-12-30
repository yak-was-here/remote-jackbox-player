/**
 * The low-quality filter: while its setting is on, Find leaves these channels out of the streams by
 * game, the followed channels and the random stream. A link to one, pasted into the URL bar, still plays.
 *
 * To add a channel, add a line with its user ID, its login (the name in twitch.tv/<login>) or both.
 * Give both if you can: the ID keeps matching after a channel is renamed.
 */
export type LowQualityChannel = { reason: string } & ({ userId: string; login?: string } | { userId?: string; login: string })

export const LOW_QUALITY_CHANNELS: readonly LowQualityChannel[] = [
	{ userId: '180833069', login: 'cpt_meticulous', reason: 'Runs re-runs all day.' },
]

export function isLowQuality(stream: { user_id: string; user_login: string }, channels: readonly LowQualityChannel[] = LOW_QUALITY_CHANNELS): boolean {
	const login = stream.user_login.toLowerCase()
	return channels.some((entry) => entry.userId === stream.user_id || entry.login?.toLowerCase() === login)
}
