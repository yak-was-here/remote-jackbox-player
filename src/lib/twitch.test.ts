import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

import { BLOCKED_STREAMERS, isBlocked } from './blocked-streamers'
import { SESSION_KEYS } from './storage'
import {
	JACKBOX_GAMES,
	advanceCursor,
	buildAuthorizeUrl,
	consumeOauthCallbackScript,
	createOauthState,
	gamesFor,
	NAUGHTY_PACK_ID,
	hasFollowScope,
	mergeStreams,
	listFollowedJackboxStreams,
	listJackboxStreams,
	byViewers,
	sortStreams,
	groupByGame,
	thumbnailFor,
	oauthStateMatches,
	parseOauthCallback,
	parseStream,
	parseValidation,
	pickRandomItem,
	underViewers,
	redirectUriForLocation,
	revokeToken,
	validateToken,
	type TwitchStream,
} from './twitch'

const stream = (overrides: Partial<TwitchStream> = {}): TwitchStream => ({
	id: '1',
	user_id: '10',
	user_login: 'coolname',
	user_name: 'CoolName',
	game_id: '493174',
	game_name: 'Jackbox Party Packs',
	type: 'live',
	title: 'Party',
	viewer_count: 3,
	started_at: '2026-01-01T00:00:00Z',
	language: 'en',
	thumbnail_url: 'https://example.com/thumb.jpg',
	tags: ['Party'],
	is_mature: false,
	...overrides,
})

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' },
	})
}

describe('oauth', () => {
	it('parses an implicit grant and an access denial', () => {
		const grant = parseOauthCallback('#access_token=abc&scope=user%3Aread%3Afollows&state=xyz&token_type=bearer&expires_in=3600')
		expect(grant).toEqual({
			type: 'token',
			grant: {
				accessToken: 'abc',
				tokenType: 'bearer',
				scope: ['user:read:follows'],
				state: 'xyz',
				expiresIn: 3600,
			},
		})
		const denied = parseOauthCallback('#error=access_denied&error_description=The+user+denied+you+access&state=xyz')
		expect(denied?.type).toBe('error')
		if (denied?.type === 'error') expect(denied.error.errorDescription).toBe('The user denied you access')
	})

	it('rejects a callback whose state does not match', () => {
		expect(oauthStateMatches('expected', 'expected')).toBe(true)
		expect(oauthStateMatches('expected', 'other')).toBe(false)
		expect(oauthStateMatches(null, 'expected')).toBe(false)
	})

	it('builds an implicit authorize url with a scope and no client secret', () => {
		const url = new URL(
			buildAuthorizeUrl({
				clientId: 'public-id',
				redirectUri: 'http://localhost:3000/',
				state: 'state-1',
				forceVerify: true,
			}),
		)
		expect(url.origin + url.pathname).toBe('https://id.twitch.tv/oauth2/authorize')
		expect(url.searchParams.get('response_type')).toBe('token')
		expect(url.searchParams.get('client_secret')).toBeNull()
		expect(url.searchParams.get('scope')).toBe('user:read:follows')
		expect(url.searchParams.get('force_verify')).toBe('true')
		expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:3000/')
	})

	it('builds the redirect uri from the current origin and path', () => {
		expect(redirectUriForLocation({ origin: 'http://localhost:3000', pathname: '/' })).toBe('http://localhost:3000/')
		expect(redirectUriForLocation({ origin: 'http://127.0.0.1:3000', pathname: '' })).toBe('http://127.0.0.1:3000/')
		expect(
			redirectUriForLocation({
				origin: 'https://remote-jackbox-player-git-preview-team-yak-was-here.vercel.app',
				pathname: '/',
			}),
		).toBe('https://remote-jackbox-player-git-preview-team-yak-was-here.vercel.app/')
		expect(
			redirectUriForLocation({
				origin: 'https://remote-jackbox-player.vercel.app',
				pathname: '/player',
			}),
		).toBe('https://remote-jackbox-player.vercel.app/player')
		const preview = redirectUriForLocation({
			origin: 'https://remote-jackbox-player-k5qexjpdr-team-yak-was-here.vercel.app',
			pathname: '/',
		})
		expect(preview).toBe('https://remote-jackbox-player-k5qexjpdr-team-yak-was-here.vercel.app/')
		expect(preview).not.toContain('remote-jackbox-player.yak-was-here.com')
		expect(preview).not.toContain('isaacyakl.com')
		expect(preview).not.toContain('?')
		expect(preview).not.toContain('#')
	})

	it('strips the token hash into session storage before analytics can read it', () => {
		expect(consumeOauthCallbackScript).toContain(SESSION_KEYS.oauthCallback)
		expect(consumeOauthCallbackScript).toContain('history.replaceState')
		expect(consumeOauthCallbackScript).not.toContain('console.log')
	})

	it('moves a query-string sign-in error out of the address bar and keeps the stream url', () => {
		const stored = new Map<string, string>()
		const replaced: string[] = []
		runInNewContext(consumeOauthCallbackScript, {
			URLSearchParams,
			location: {
				hash: '',
				pathname: '/',
				search: '?streamURL=https%3A%2F%2Fexample.com%2Flive&error=access_denied&error_description=The+user+denied+you+access&state=abc',
			},
			sessionStorage: { setItem: (key: string, value: string) => stored.set(key, value) },
			history: { replaceState: (_data: unknown, _title: string, url: string) => replaced.push(url) },
		})
		expect(parseOauthCallback(stored.get(SESSION_KEYS.oauthCallback) ?? '')).toEqual({
			type: 'error',
			error: { error: 'access_denied', errorDescription: 'The user denied you access', state: 'abc' },
		})
		expect(replaced).toEqual(['/?streamURL=https%3A%2F%2Fexample.com%2Flive'])
	})

	it('creates an opaque state', () => {
		const state = createOauthState(() => new Uint8Array([1, 2, 15]))
		expect(state).toBe('01020f')
	})
})

describe('helix parsing', () => {
	it('parses a validation payload', () => {
		expect(
			parseValidation({
				client_id: 'public-id',
				login: 'yak',
				scopes: ['user:read:follows'],
				user_id: '42',
				expires_in: 99,
			}),
		).toMatchObject({ user_id: '42', expires_in: 99 })
		expect(parseValidation({ client_id: 'x' })).toBeNull()
		expect(hasFollowScope(['user:read:follows'])).toBe(true)
		expect(hasFollowScope([])).toBe(false)
	})

	it('drops malformed streams instead of trusting them', () => {
		expect(parseStream(stream())?.user_login).toBe('coolname')
		expect(parseStream({ id: '1' })).toBeNull()
	})

	it('stops pagination when the cursor repeats', () => {
		const seen = new Set<string>(['cursor-a'])
		expect(advanceCursor(seen, 'cursor-a')).toBeNull()
		expect(advanceCursor(seen, 'cursor-b')).toBe('cursor-b')
		expect(advanceCursor(seen, null)).toBeNull()
		expect(pickRandomItem([stream()], () => 0)?.user_login).toBe('coolname')
		expect(pickRandomItem([], () => 0)).toBeNull()
	})
})

describe('twitch requests', () => {
	it('validates a token and treats 401 as signed out', async () => {
		const ok = await validateToken('token', async () =>
			jsonResponse({
				client_id: 'public-id',
				login: 'yak',
				scopes: ['user:read:follows'],
				user_id: '42',
				expires_in: 10,
			}),
		)
		expect(ok.ok).toBe(true)
		const denied = await validateToken('token', async () => jsonResponse({ status: 401, message: 'invalid access token' }, 401))
		expect(denied).toEqual({ ok: false, status: 401 })
	})

	it('reports revoke failure without throwing', async () => {
		expect(await revokeToken('public-id', 'token', async () => new Response(null, { status: 200 }))).toBe(true)
		expect(await revokeToken('public-id', 'token', async () => Promise.reject(new Error('cors')))).toBe(false)
	})

	it('stops a search on 401 instead of looping', async () => {
		let calls = 0
		const result = await listJackboxStreams({
			token: 'token',
			games: [JACKBOX_GAMES[0]],
			fetchImpl: async () => {
				calls += 1
				return jsonResponse({ message: 'invalid' }, 401)
			},
		})
		expect(result).toMatchObject({ ok: false, reason: 'unauthorized' })
		expect(calls).toBe(1)
	})

	it('stops a search on 429', async () => {
		let calls = 0
		const result = await listJackboxStreams({
			token: 'token',
			games: JACKBOX_GAMES,
			fetchImpl: async () => {
				calls += 1
				return jsonResponse({ message: 'slow down' }, 429)
			},
		})
		expect(result).toMatchObject({ ok: false, reason: 'rate-limited' })
		expect(calls).toBe(1)
	})

	it('searches every category in one request and follows the pages', async () => {
		const urls: URL[] = []
		const result = await listJackboxStreams({
			token: 'token',
			fetchImpl: async (input) => {
				urls.push(new URL(String(input)))
				return urls.length === 1
					? jsonResponse({ data: [stream({ viewer_count: 3, user_login: 'first' })], pagination: { cursor: 'next' } })
					: jsonResponse({ data: [stream({ id: '2', user_id: '2', viewer_count: 1, user_login: 'second' })], pagination: {} })
			},
		})
		expect(result).toMatchObject({ ok: true, streams: [{ user_login: 'first' }, { user_login: 'second' }] })
		expect(urls).toHaveLength(2)
		// Streams in every language are wanted.
		expect(urls.some((url) => url.searchParams.has('language'))).toBe(false)
		expect(urls[0].searchParams.getAll('game_id')).toEqual(JACKBOX_GAMES.map((game) => game.game_id))
		expect(urls[1].searchParams.get('after')).toBe('next')
	})

	it('asks Twitch afresh each time, never the browser cache', async () => {
		let init: RequestInit | undefined
		await listJackboxStreams({
			token: 'token',
			fetchImpl: async (_input, options) => {
				init = options
				return jsonResponse({ data: [], pagination: {} })
			},
		})
		expect(init?.cache).toBe('no-store')
	})

	it('has no repeated category and fits in one request', () => {
		expect(new Set(JACKBOX_GAMES.map((game) => game.game_id)).size).toBe(JACKBOX_GAMES.length)
		expect(JACKBOX_GAMES.length).toBeLessThanOrEqual(100)
	})

	const channel = (viewers: number) => stream({ user_id: String(viewers), viewer_count: viewers, user_login: `viewers${viewers}` })
	it('joins the followed channels to the rest, each channel once', () => {
		const merged = mergeStreams([channel(2), channel(40)], [stream({ user_id: '40', viewer_count: 41 }), channel(7)])
		expect(merged.map((entry) => entry.viewer_count)).toEqual([2, 40, 7])
	})

	it('keeps the streams under the chosen number of viewers', () => {
		const all = [80, 8, 7, 4, 3].map(channel)
		const counts = (limit: 4 | 8 | null) => underViewers(all, limit).map((entry) => entry.viewer_count)
		expect(counts(null)).toEqual([80, 8, 7, 4, 3])
		expect(counts(8)).toEqual([7, 4, 3])
		expect(counts(4)).toEqual([3])
	})

	it('leaves the naughty pack out unless it is asked for', () => {
		const ids = (include: boolean) => gamesFor(include).map((game) => game.game_id)
		expect(ids(false)).not.toContain(NAUGHTY_PACK_ID)
		expect(ids(true)).toContain(NAUGHTY_PACK_ID)
		expect(ids(true)).toHaveLength(ids(false).length + 1)
	})

	it('lists followed jackbox streams from the current followed-streams endpoint', async () => {
		const calls: string[] = []
		const result = await listFollowedJackboxStreams({
			token: 'token',
			userId: '42',
			fetchImpl: async (input) => {
				const url = String(input)
				calls.push(url)
				if (url.includes('/streams/followed')) {
					expect(url).not.toContain('/users/follows')
					return jsonResponse({
						data: [
							stream({ viewer_count: 4, user_id: '10', user_login: 'one' }),
							stream({ id: '9', game_id: '1', game_name: 'Other', user_id: '11', user_login: 'other' }),
							stream({ id: '3', viewer_count: 9, user_id: '12', user_login: 'two', game_id: '492935' }),
						],
						pagination: {},
					})
				}
				throw new Error(`unexpected request ${url}`)
			},
		})
		expect(calls[0]).toContain('https://api.twitch.tv/helix/streams/followed')
		expect(result.ok).toBe(true)
		if (result.ok) expect(result.streams.map((item) => item.user_login)).toEqual(['one', 'two'])
	})

	it('lists every page of streams once', async () => {
		const result = await listJackboxStreams({
			token: 'token',
			fetchImpl: async (input) =>
				String(input).includes('after=next')
					? jsonResponse({ data: [stream({ user_id: '1' }), stream({ user_id: '2', user_login: 'two' })], pagination: {} })
					: jsonResponse({ data: [stream({ user_id: '1' })], pagination: { cursor: 'next' } }),
		})
		expect(result.ok && result.streams.map((item) => item.user_id)).toEqual(['1', '2'])
	})

	it('orders streams by viewers and groups them by game', () => {
		const streams = [
			stream({ user_id: 'a', viewer_count: 9, game_id: '490414' }),
			stream({ user_id: 'b', viewer_count: 2, game_id: '490414' }),
			stream({ user_id: 'c', viewer_count: 5 }),
		]
		expect(byViewers(streams).map((item) => item.user_id)).toEqual(['b', 'c', 'a'])
		expect(groupByGame(streams).map((group) => [group.gameName, group.streams.map((item) => item.user_id)])).toEqual([
			['Jackbox Party Packs', ['c']],
			['Quiplash', ['b', 'a']],
		])
	})

	it('orders streams by name, whatever the capitals', () => {
		const streams = [stream({ user_name: 'bravo' }), stream({ user_name: 'Alpha' }), stream({ user_name: 'charlie' })]
		expect(sortStreams(streams, 'name').map((item) => item.user_name)).toEqual(['Alpha', 'bravo', 'charlie'])
		expect(sortStreams(streams, 'name-desc').map((item) => item.user_name)).toEqual(['charlie', 'bravo', 'Alpha'])
	})

	it('orders streams from the most viewers down', () => {
		const streams = [stream({ viewer_count: 3 }), stream({ viewer_count: 90 }), stream({ viewer_count: 12 })]
		expect(sortStreams(streams, 'viewers-desc').map((item) => item.viewer_count)).toEqual([90, 12, 3])
	})

	it('asks Twitch for a small thumbnail', () => {
		expect(thumbnailFor(stream({ thumbnail_url: 'https://example.com/a-{width}x{height}.jpg' }))).toBe('https://example.com/a-160x90.jpg')
	})
})

describe('blocked channels', () => {
	const blocked = stream({ id: '2', user_id: '180833069', user_login: 'renamed' })
	const kept = stream()
	const answer = async () => new Response(JSON.stringify({ data: [blocked, kept], pagination: {} }))

	it('matches by user ID or by login, whatever its case', () => {
		expect(isBlocked(blocked)).toBe(true)
		expect(isBlocked(stream({ user_login: 'CPT_Meticulous' }))).toBe(true)
		expect(isBlocked(kept)).toBe(false)
		expect(isBlocked(kept, [{ login: 'CoolName', reason: 'test' }])).toBe(true)
	})

	it('names each blocked channel in a way that can match', () => {
		for (const entry of BLOCKED_STREAMERS) {
			if (entry.userId !== undefined) expect(entry.userId).toMatch(/^\d+$/)
			if (entry.login !== undefined) expect(entry.login).toMatch(/^\w+$/)
		}
	})

	it('leaves them out of the live streams and the followed ones', async () => {
		const all = await listJackboxStreams({ token: 't', fetchImpl: answer })
		const followed = await listFollowedJackboxStreams({ token: 't', userId: '1', fetchImpl: answer })
		for (const result of [all, followed]) {
			expect(result.ok && result.streams.map((found) => found.user_login)).toEqual(['coolname'])
		}
	})
})
