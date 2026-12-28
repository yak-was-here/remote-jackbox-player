import { SESSION_KEYS } from './storage'

/** Public OAuth client id for the implicit grant. This is not a client secret. */
export const TWITCH_CLIENT_ID = '0h2wo7u731sh7c2r3st47cf6dtpnn9'

export const TWITCH_SCOPE = 'user:read:follows'
export const LOW_VIEWER_LIMIT = 8

export const NAUGHTY_PACK_ID = '1723362790'
export const MAX_HELIX_PAGES = 10
export const VALIDATION_INTERVAL_MS = 60 * 60 * 1000

/** Twitch categories for Jackbox titles. Each ID comes from its category page on twitch.tv. */
export const JACKBOX_GAMES = [
	{ game_name: 'Jackbox Party Packs', game_id: '493174' },
	{ game_name: 'The Jackbox Naughty Pack', game_id: '1723362790' },
	{ game_name: 'Drawful 2', game_id: '492935' },
	{ game_name: 'Quiplash', game_id: '490414' },
	{ game_name: 'Fibbage', game_id: '476477' },
	{ game_name: 'Fibbage XL', game_id: '290552641' },
	{ game_name: 'Fibbage 4', game_id: '216744538' },
	{ game_name: 'Quiplash 2 InterLASHional', game_id: '70506389' },
	{ game_name: 'Quiplash 3', game_id: '1387300509' },
	{ game_name: 'Trivia Murder Party 3', game_id: '1608785203' },
	{ game_name: "Fakin' It All Night Long", game_id: '18978591' },
	{ game_name: "You Don't Know Jack", game_id: '4294' },
] as const

export type JackboxGame = (typeof JACKBOX_GAMES)[number]

/**
 * Runs in <head>. Moves the OAuth result out of the address bar into session storage.
 * Twitch returns a token in the hash, but an error (such as Cancel) in the query string.
 */
export const consumeOauthCallbackScript = `(function(){try{
var key=${JSON.stringify(SESSION_KEYS.oauthCallback)};
var hash=location.hash.charAt(0)==="#" ? location.hash.slice(1) : location.hash;
if(hash.indexOf("access_token=")!==-1||hash.indexOf("error=")!==-1){
sessionStorage.setItem(key,hash);
history.replaceState(null,"",location.pathname+location.search);
return;
}
var query=new URLSearchParams(location.search);
if(!query.get("error"))return;
var result=new URLSearchParams();
["error","error_description","state"].forEach(function(name){
if(query.has(name))result.set(name,query.get(name));
query.delete(name);
});
sessionStorage.setItem(key,result.toString());
var rest=query.toString();
history.replaceState(null,"",location.pathname+(rest ? "?"+rest : "")+location.hash);
}catch(e){}})();`

export interface ImplicitGrant {
	accessToken: string
	tokenType: string
	scope: string[]
	state: string
	expiresIn: number | null
}

export interface OauthError {
	error: string
	errorDescription: string
	state: string
}

export type OauthCallback = { type: 'token'; grant: ImplicitGrant } | { type: 'error'; error: OauthError }

export interface TwitchValidation {
	client_id: string
	login: string | null
	scopes: string[]
	user_id: string | null
	expires_in: number
}

export interface TwitchStream {
	id: string
	user_id: string
	user_login: string
	user_name: string
	game_id: string
	game_name: string
	type: string
	title: string
	viewer_count: number
	started_at: string
	language: string
	thumbnail_url: string
	tags: string[] | null
	is_mature: boolean
}

export type ApiReason = 'unauthorized' | 'rate-limited' | 'error' | 'empty' | 'missing-user'

export interface ApiFailure {
	ok: false
	status: number
	reason: ApiReason
	message: string
}

export interface RandomStreamSuccess {
	ok: true
	url: string
	stream: TwitchStream
}

export type RandomStreamResult = RandomStreamSuccess | ApiFailure

export interface StreamListSuccess {
	ok: true
	streams: TwitchStream[]
}

export type StreamListResult = StreamListSuccess | ApiFailure

interface HelixPage<T> {
	data: T[]
	cursor: string | null
}

interface HelixSuccess<T> {
	ok: true
	data: T[]
	cursor: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null
}

function readString(value: unknown): string | null {
	return typeof value === 'string' ? value : null
}

function readNumber(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readBoolean(value: unknown): boolean | null {
	return typeof value === 'boolean' ? value : null
}

function readStringList(value: unknown): string[] | null {
	if (!Array.isArray(value)) return null
	const items: string[] = []
	for (const item of value) {
		if (typeof item !== 'string') return null
		items.push(item)
	}
	return items
}

export function parseOauthCallback(hash: string): OauthCallback | null {
	const raw = hash.startsWith('#') ? hash.slice(1) : hash
	if (raw === '') return null
	const params = new URLSearchParams(raw)
	const accessToken = params.get('access_token')
	if (accessToken !== null && accessToken !== '') {
		const expiresRaw = params.get('expires_in')
		const expiresIn = expiresRaw === null ? null : Number(expiresRaw)
		const scope = params.get('scope') ?? ''
		return {
			type: 'token',
			grant: {
				accessToken,
				tokenType: params.get('token_type') ?? 'bearer',
				scope: scope.split(/[+\s]/).filter((item) => item !== ''),
				state: params.get('state') ?? '',
				expiresIn: expiresIn !== null && Number.isFinite(expiresIn) ? expiresIn : null,
			},
		}
	}
	const error = params.get('error')
	if (error === null) return null
	return {
		type: 'error',
		error: {
			error,
			errorDescription: params.get('error_description') ?? '',
			state: params.get('state') ?? '',
		},
	}
}

export function oauthStateMatches(expected: string | null, received: string): boolean {
	return expected !== null && expected !== '' && expected === received
}

export function createOauthState(randomBytes?: (length: number) => Uint8Array): string {
	const bytes = randomBytes ? randomBytes(16) : cryptoRandomBytes(16)
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function cryptoRandomBytes(length: number): Uint8Array {
	const bytes = new Uint8Array(length)
	crypto.getRandomValues(bytes)
	return bytes
}

export function buildAuthorizeUrl(options: {
	clientId: string
	redirectUri: string
	state: string
	scope?: string
	forceVerify?: boolean
}): string {
	const params = new URLSearchParams({
		client_id: options.clientId,
		redirect_uri: options.redirectUri,
		response_type: 'token',
		scope: options.scope ?? TWITCH_SCOPE,
		state: options.state,
	})
	if (options.forceVerify) params.set('force_verify', 'true')
	return `https://id.twitch.tv/oauth2/authorize?${params.toString()}`
}

/** OAuth redirect for this page. Search and hash are ignored so the value stays a stable, registrable URI. */
export function redirectUriForLocation(location: { origin: string; pathname: string }): string {
	const path = location.pathname.startsWith('/') ? location.pathname : `/${location.pathname}`
	return `${location.origin}${path}`
}

export function expiresAtFromSeconds(expiresIn: number, now = Date.now()): number {
	return now + expiresIn * 1000
}

export function hasFollowScope(scopes: readonly string[]): boolean {
	return scopes.includes(TWITCH_SCOPE)
}

export function parseValidation(value: unknown): TwitchValidation | null {
	if (!isRecord(value)) return null
	const clientId = readString(value.client_id)
	const expiresIn = readNumber(value.expires_in)
	const scopes = readStringList(value.scopes)
	if (clientId === null || expiresIn === null || scopes === null) return null
	const login = value.login === null ? null : readString(value.login)
	const userId = value.user_id === null ? null : readString(value.user_id)
	if (value.login !== null && login === null) return null
	if (value.user_id !== null && userId === null) return null
	return { client_id: clientId, login, scopes, user_id: userId, expires_in: expiresIn }
}

export function parseStream(value: unknown): TwitchStream | null {
	if (!isRecord(value)) return null
	const id = readString(value.id)
	const userId = readString(value.user_id)
	const userLogin = readString(value.user_login)
	const userName = readString(value.user_name)
	const gameId = readString(value.game_id)
	const gameName = readString(value.game_name)
	const type = readString(value.type)
	const title = readString(value.title)
	const viewerCount = readNumber(value.viewer_count)
	const startedAt = readString(value.started_at)
	const language = readString(value.language)
	const thumbnailUrl = readString(value.thumbnail_url)
	const isMature = readBoolean(value.is_mature)
	if (
		id === null ||
		userId === null ||
		userLogin === null ||
		userName === null ||
		gameId === null ||
		gameName === null ||
		type === null ||
		title === null ||
		viewerCount === null ||
		startedAt === null ||
		language === null ||
		thumbnailUrl === null ||
		isMature === null
	) {
		return null
	}
	const tags = value.tags === null ? null : readStringList(value.tags)
	if (value.tags !== null && tags === null) return null
	return {
		id,
		user_id: userId,
		user_login: userLogin,
		user_name: userName,
		game_id: gameId,
		game_name: gameName,
		type,
		title,
		viewer_count: viewerCount,
		started_at: startedAt,
		language,
		thumbnail_url: thumbnailUrl,
		tags,
		is_mature: isMature,
	}
}

export function parseHelixPage<T>(value: unknown, parseItem: (item: unknown) => T | null): HelixPage<T> | null {
	if (!isRecord(value) || !Array.isArray(value.data)) return null
	const data: T[] = []
	for (const item of value.data) {
		const parsed = parseItem(item)
		if (parsed !== null) data.push(parsed)
	}
	let cursor: string | null = null
	if (value.pagination !== undefined) {
		if (!isRecord(value.pagination)) return null
		if (value.pagination.cursor !== undefined) {
			const parsedCursor = readString(value.pagination.cursor)
			if (parsedCursor === null) return null
			cursor = parsedCursor
		}
	}
	return { data, cursor }
}

export function isLowViewerStream(stream: TwitchStream, limit = LOW_VIEWER_LIMIT): boolean {
	return stream.viewer_count <= limit
}

export function advanceCursor(seen: ReadonlySet<string>, cursor: string | null): string | null {
	if (cursor === null || cursor === '' || seen.has(cursor)) return null
	return cursor
}

export function pickRandomItem<T>(items: readonly T[], random: () => number): T | null {
	if (items.length === 0) return null
	const index = Math.floor(random() * items.length)
	return items[index] ?? null
}

export function formatViewerCount(count: number): string {
	if (count === 1) return '1 viewer'
	if (count === 0) return 'No viewers'
	return `${count.toLocaleString()} viewers`
}

/** The categories to search. The Naughty Pack is left out unless it is asked for. */
export function gamesFor(includeNaughty: boolean, games: readonly JackboxGame[] = JACKBOX_GAMES): readonly JackboxGame[] {
	return includeNaughty ? games : games.filter((game) => game.game_id !== NAUGHTY_PACK_ID)
}

export function jackboxGameIds(games: readonly JackboxGame[] = JACKBOX_GAMES): Set<string> {
	return new Set(games.map((game) => game.game_id))
}

/** Fewest viewers first, as that is where a seat is most likely. */
export function byViewers(streams: readonly TwitchStream[]): TwitchStream[] {
	return [...streams].sort((left, right) => left.viewer_count - right.viewer_count)
}

export type StreamSort = 'viewers' | 'name'

export function sortStreams(streams: readonly TwitchStream[], sort: StreamSort): TwitchStream[] {
	if (sort === 'viewers') return byViewers(streams)
	return [...streams].sort((left, right) => left.user_name.localeCompare(right.user_name, undefined, { sensitivity: 'base' }))
}

export interface GameStreams {
	gameId: string
	gameName: string
	streams: TwitchStream[]
}

/** One group for each category that has a stream, in the order the categories are listed. */
export function groupByGame(streams: readonly TwitchStream[], games: readonly JackboxGame[] = JACKBOX_GAMES, sort: StreamSort = 'viewers'): GameStreams[] {
	return games
		.map((game) => ({ gameId: game.game_id, gameName: game.game_name, streams: sortStreams(streams.filter((stream) => stream.game_id === game.game_id), sort) }))
		.filter((group) => group.streams.length > 0)
}

export function thumbnailFor(stream: TwitchStream, width = 160, height = 90): string {
	return stream.thumbnail_url.replace('{width}', String(width)).replace('{height}', String(height))
}

async function helixGet<T>(
	url: URL,
	token: string,
	clientId: string,
	parse: (value: unknown) => HelixPage<T> | null,
	fetchImpl: typeof fetch,
): Promise<HelixSuccess<T> | ApiFailure> {
	let response: Response
	try {
		response = await fetchImpl(url, {
			headers: {
				'Client-ID': clientId,
				Authorization: `Bearer ${token}`,
			},
		})
	} catch {
		return { ok: false, status: 0, reason: 'error', message: 'Network error talking to Twitch.' }
	}
	if (response.status === 401) {
		return { ok: false, status: 401, reason: 'unauthorized', message: 'Twitch rejected the access token.' }
	}
	if (response.status === 429) {
		return {
			ok: false,
			status: 429,
			reason: 'rate-limited',
			message: 'Twitch rate limit reached. Try again in a moment.',
		}
	}
	if (!response.ok) {
		return { ok: false, status: response.status, reason: 'error', message: `Twitch request failed (${response.status}).` }
	}
	let body: unknown
	try {
		body = await response.json()
	} catch {
		return { ok: false, status: response.status, reason: 'error', message: 'Twitch returned an unreadable response.' }
	}
	const page = parse(body)
	if (page === null) {
		return { ok: false, status: response.status, reason: 'error', message: 'Twitch returned an unexpected response.' }
	}
	return { ok: true, data: page.data, cursor: page.cursor }
}

export async function validateToken(
	token: string,
	fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true; validation: TwitchValidation } | { ok: false; status: number }> {
	let response: Response
	try {
		response = await fetchImpl('https://id.twitch.tv/oauth2/validate', {
			headers: { Authorization: `OAuth ${token}` },
		})
	} catch {
		return { ok: false, status: 0 }
	}
	if (!response.ok) return { ok: false, status: response.status }
	let body: unknown
	try {
		body = await response.json()
	} catch {
		return { ok: false, status: response.status }
	}
	const validation = parseValidation(body)
	if (validation === null) return { ok: false, status: response.status }
	return { ok: true, validation }
}

export async function revokeToken(clientId: string, token: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
	try {
		const response = await fetchImpl('https://id.twitch.tv/oauth2/revoke', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({ client_id: clientId, token }),
		})
		return response.ok
	} catch {
		return false
	}
}

/** Every live English stream in the categories. */
export async function listJackboxStreams(options: {
	token: string
	clientId?: string
	games?: readonly JackboxGame[]
	fetchImpl?: typeof fetch
	maxPages?: number
}): Promise<StreamListResult> {
	const clientId = options.clientId ?? TWITCH_CLIENT_ID
	const games = options.games ?? JACKBOX_GAMES
	const fetchImpl = options.fetchImpl ?? fetch
	const maxPages = options.maxPages ?? MAX_HELIX_PAGES
	// A stream can move between pages while they are being read, so keep one of each.
	const streams = new Map<string, TwitchStream>()
	const seen = new Set<string>()
	let cursor: string | null = null

	// Get Streams takes up to 100 game_id values, so one search covers every category.
	for (let page = 0; page < maxPages; page += 1) {
		const url = new URL('https://api.twitch.tv/helix/streams')
		url.searchParams.set('language', 'en')
		url.searchParams.set('first', '100')
		for (const game of games) url.searchParams.append('game_id', game.game_id)
		if (cursor !== null) url.searchParams.set('after', cursor)
		const result = await helixGet(url, options.token, clientId, (value) => parseHelixPage(value, parseStream), fetchImpl)
		if (!result.ok) return result
		for (const stream of result.data) streams.set(stream.user_id, stream)
		const next = advanceCursor(seen, result.cursor)
		if (next === null) break
		seen.add(next)
		cursor = next
	}

	return { ok: true, streams: [...streams.values()] }
}

export async function findJackboxStream(options: {
	token: string
	/** Pick from streams with this many viewers or fewer when any are live. Null picks from them all. */
	viewerLimit?: number | null
	clientId?: string
	games?: readonly JackboxGame[]
	fetchImpl?: typeof fetch
	random?: () => number
	maxPages?: number
}): Promise<RandomStreamResult> {
	const found = await listJackboxStreams(options)
	if (!found.ok) return found
	const pool = found.streams
	const limit = options.viewerLimit === undefined ? LOW_VIEWER_LIMIT : options.viewerLimit
	const small = limit === null ? [] : pool.filter((candidate) => isLowViewerStream(candidate, limit))
	const stream = pickRandomItem(small.length > 0 ? small : pool, options.random ?? Math.random)
	if (stream === null) {
		return { ok: false, status: 0, reason: 'empty', message: 'No Jackbox streams are live right now.' }
	}
	const login = stream.user_login || stream.user_name
	return { ok: true, url: `https://twitch.tv/${login}`, stream }
}

export async function listFollowedJackboxStreams(options: {
	token: string
	userId: string | null
	clientId?: string
	games?: readonly JackboxGame[]
	fetchImpl?: typeof fetch
	maxPages?: number
}): Promise<StreamListResult> {
	if (options.userId === null || options.userId === '') {
		return { ok: false, status: 0, reason: 'missing-user', message: 'Twitch did not return a user id for this token.' }
	}
	const clientId = options.clientId ?? TWITCH_CLIENT_ID
	const games = options.games ?? JACKBOX_GAMES
	const fetchImpl = options.fetchImpl ?? fetch
	const maxPages = options.maxPages ?? MAX_HELIX_PAGES
	const gameIds = jackboxGameIds(games)
	const matches: TwitchStream[] = []
	const seen = new Set<string>()
	let cursor: string | null = null

	for (let page = 0; page < maxPages; page += 1) {
		const url = new URL('https://api.twitch.tv/helix/streams/followed')
		url.searchParams.set('user_id', options.userId)
		url.searchParams.set('first', '100')
		if (cursor !== null) url.searchParams.set('after', cursor)
		const result = await helixGet(url, options.token, clientId, (value) => parseHelixPage(value, parseStream), fetchImpl)
		if (!result.ok) return result
		for (const stream of result.data) {
			if (gameIds.has(stream.game_id)) matches.push(stream)
		}
		const next = advanceCursor(seen, result.cursor)
		if (next === null) break
		seen.add(next)
		cursor = next
	}

	return { ok: true, streams: matches }
}
