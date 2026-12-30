import { expect, test, type Page } from '@playwright/test'

import { closeFind } from './close-find'
import { openAsInstalled } from './no-prompt'

const embedStub = `window.Twitch={Embed:class{constructor(id){document.getElementById(id).appendChild(document.createElement('iframe'))}addEventListener(){}getPlayer(){return{play(){},isPaused(){return false}}}}};window.Twitch.Embed.VIDEO_READY='ready'`

const stream = {
	id: 'id-quiet',
	user_id: 'user-quiet',
	user_login: 'quiet',
	user_name: 'quiet',
	game_id: '493174',
	game_name: 'Jackbox Party Packs',
	type: 'live',
	title: 'quiet is playing',
	viewer_count: 3,
	started_at: '2027-01-01T00:00:00Z',
	language: 'en',
	thumbnail_url: 'https://static-cdn.jtvnw.net/quiet-{width}x{height}.jpg',
	tags: [],
	is_mature: false,
}

test.beforeEach(async ({ page }) => {
	await openAsInstalled(page)
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	await page.route('https://embed.twitch.tv/embed/v1.js', (route) => route.fulfill({ contentType: 'application/javascript', body: embedStub }))
	// Stands in for Google Analytics, which is off in tests, and keeps what it is told across page loads.
	await page.addInitScript(() => {
		;(window as unknown as { gtag: (...args: unknown[]) => void }).gtag = (...args) => {
			const seen = JSON.parse(sessionStorage.getItem('events') ?? '[]')
			sessionStorage.setItem('events', JSON.stringify([...seen, args]))
		}
	})
})

const events = (page: Page) =>
	page.evaluate(() => (JSON.parse(sessionStorage.getItem('events') ?? '[]') as [string, string, { method?: string }][]).map(([, name, params]) => (params.method ? `${name} ${params.method}` : name)))

async function ready(page: Page, path = '/') {
	await page.goto(path)
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
}

test('counts Find when a person opens it, not when it greets them', async ({ page }) => {
	await ready(page)
	await closeFind(page)
	expect(await events(page)).toEqual([])
	// A phone closes the menu shortly after load.
	await page.waitForTimeout(1500)
	const menu = page.locator('#menuButton')
	if ((await menu.getAttribute('aria-expanded')) === 'false') await menu.click()
	await page.locator('#findStreamButton').click()
	await expect(page.getByRole('dialog', { name: 'Find a stream' })).toBeVisible()
	expect(await events(page)).toEqual(['find_open'])
})

test('counts a stream opened from a link once, and not again on reload', async ({ page }) => {
	await ready(page, `/?streamURL=${encodeURIComponent('https://twitch.tv/somechannel')}`)
	await expect.poll(() => events(page)).toEqual(['stream_join link'])
	await page.reload()
	await expect(page.locator('#twitchVideo iframe')).toHaveCount(1)
	expect(await events(page)).toEqual(['stream_join link'])
})

test('counts a typed address, without naming the channel', async ({ page }) => {
	await ready(page)
	await closeFind(page)
	await page.locator('#streamURL').fill('twitch.tv/somechannel')
	await page.locator('#streamURL').press('Enter')
	await expect.poll(() => events(page)).toEqual(['stream_join address'])
	expect(await page.evaluate(() => sessionStorage.getItem('events'))).not.toContain('somechannel')
})

for (const { method, choose } of [
	{ method: 'list', choose: (page: Page) => page.locator('[data-stream-name="quiet"]').click() },
	{ method: 'random', choose: (page: Page) => page.locator('#pickStreamButton').click() },
]) {
	test(`counts a stream picked from Find: ${method}`, async ({ page }) => {
		await page.route('https://id.twitch.tv/oauth2/validate', (route) =>
			route.fulfill({ json: { client_id: 'x', login: 'someone', user_id: '1', scopes: ['user:read:follows'], expires_in: 3600 } }),
		)
		await page.route('https://api.twitch.tv/helix/streams**', (route) => route.fulfill({ json: { data: route.request().url().includes('/followed') ? [] : [stream], pagination: {} } }))
		await page.addInitScript(() => localStorage.setItem('rjp-twitchAuthToken', 'token'))
		await ready(page)
		await expect(page.locator('[data-stream-name="quiet"]').first()).toBeVisible()
		await choose(page)
		await expect.poll(() => events(page)).toEqual([`stream_join ${method}`])
	})
}

test('counts a Twitch sign-in once', async ({ page }) => {
	await page.route('https://id.twitch.tv/oauth2/authorize**', (route) => {
		const request = new URL(route.request().url())
		const back = new URL(request.searchParams.get('redirect_uri') ?? '')
		back.hash = `access_token=token&token_type=bearer&scope=user%3Aread%3Afollows&state=${request.searchParams.get('state')}`
		return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(back.href)})</script>` })
	})
	await page.route('https://id.twitch.tv/oauth2/validate', (route) =>
		route.fulfill({ json: { client_id: 'x', login: 'someone', user_id: '1', scopes: ['user:read:follows'], expires_in: 3600 } }),
	)
	await page.route('https://api.twitch.tv/helix/streams**', (route) => route.fulfill({ json: { data: [], pagination: {} } }))
	await ready(page)
	await page.locator('#findConnectButton').click()
	// Reading fails while the browser is between pages, so that is tried again.
	await expect.poll(() => events(page).catch(() => [])).toEqual(['twitch_connect'])
})
