import { expect, test, type Page } from '@playwright/test'

const embedStub = `window.Twitch={Embed:class{constructor(id){document.getElementById(id).appendChild(document.createElement('iframe'))}addEventListener(){}getPlayer(){return{play(){}}}}};window.Twitch.Embed.VIDEO_READY='ready'`

test.beforeEach(async ({ page }) => {
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	await page.route('https://embed.twitch.tv/embed/v1.js', (route) => route.fulfill({ contentType: 'application/javascript', body: embedStub }))
})

async function openReadyPlayer(page: Page, path = '/') {
	await page.goto(path)
	await waitUntilReady(page)
}

async function waitUntilReady(page: Page) {
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
}

/** Sends every Twitch sign-in straight back with an error in the query string, as Twitch does. */
async function failSignIn(page: Page, error: string) {
	const attempts: string[] = []
	await page.route('https://id.twitch.tv/oauth2/authorize**', (route) => {
		const request = new URL(route.request().url())
		attempts.push(request.href)
		const back = new URL(request.searchParams.get('redirect_uri') ?? '')
		back.searchParams.set('error', error)
		back.searchParams.set('state', request.searchParams.get('state') ?? '')
		return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(back.href)})</script>` })
	})
	return attempts
}

for (const { error, alerts } of [
	{ error: 'access_denied', alerts: 0 },
	{ error: 'server_error', alerts: 1 },
]) {
	test(`returns to the player once when Twitch sign-in ends with ${error}`, async ({ page }) => {
		const attempts = await failSignIn(page, error)
		await openReadyPlayer(page)
		// Mark this page so the test can tell when Twitch has sent the browser back to a new one.
		await page.evaluate(() => document.body.setAttribute('data-before-sign-in', ''))
		await page.locator('#findStreamButton').click()
		await expect.poll(() => attempts.length).toBe(1)
		await expect(page.locator('body[data-before-sign-in]')).toHaveCount(0)
		await waitUntilReady(page)
		await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/)
		await expect(page.locator('#startPane')).toBeVisible()
		// Long enough for a second redirect to start if the loop came back.
		await page.waitForTimeout(1500)
		expect(attempts).toHaveLength(1)
		expect(await page.evaluate(() => localStorage.getItem('rjp-afterAuthAction'))).toBeNull()
		await expect(page.getByRole('alert').filter({ hasText: 'Twitch sign-in failed' })).toHaveCount(alerts)
	})
}

test('keeps the Twitch player behind How-To and removes it for a cleared url', async ({ page }) => {
	await openReadyPlayer(page, `/?streamURL=${encodeURIComponent('https://twitch.tv/somechannel')}`)
	const embed = page.locator('#twitchStream iframe')
	await expect(embed).toHaveCount(1)

	// A stream in the URL opens the menu for a moment. Wait for it to close.
	await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible()
	await page.locator('#menuButton').click()
	await page.locator('#howToButton').click()
	await expect(page.locator('#howTo')).toBeVisible()
	await expect(embed).toHaveCount(1)

	await page.keyboard.press('Escape')
	await expect(page.locator('#howTo')).toHaveCount(0)
	await page.locator('#streamURL').fill('')
	await expect(embed).toHaveCount(0)
	await expect(page.locator('#startPane')).toBeVisible()
})

test('reloads a stream that is not on Twitch', async ({ page }) => {
	let loads = 0
	await page.route('https://example.com/**', (route) => {
		loads += 1
		return route.fulfill({ contentType: 'text/html', body: 'stream' })
	})
	await openReadyPlayer(page, `/?streamURL=${encodeURIComponent('https://example.com/live')}`)
	await expect.poll(() => loads).toBe(1)
	// A stream in the address closes the menu shortly after load.
	await expect(page.locator('#menuButton')).toHaveAttribute('aria-expanded', 'false')
	await page.locator('#menuButton').click()
	await page.locator('#reloadStreamButton').click()
	await expect.poll(() => loads).toBe(2)
})
