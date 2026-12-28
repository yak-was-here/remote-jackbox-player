import { expect, test, type Page } from '@playwright/test'

// Records each player that is made, and lets a test say the video has stopped.
const embedStub = `window.__made=0;window.__plays=0;window.__paused=false;window.Twitch={Embed:class{constructor(id){window.__made++;document.getElementById(id).appendChild(document.createElement('iframe'))}addEventListener(_,ready){setTimeout(ready)}getPlayer(){return{play(){window.__plays++;window.__paused=false},isPaused(){return window.__paused}}}}};window.Twitch.Embed.VIDEO_READY='ready'`

const made = (page: Page) => page.evaluate(() => (window as unknown as { __made?: number }).__made ?? 0)
const plays = (page: Page) => page.evaluate(() => (window as unknown as { __plays: number }).__plays)

async function openStream(page: Page) {
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	await page.route('https://embed.twitch.tv/embed/v1.js', (route) => route.fulfill({ contentType: 'application/javascript', body: embedStub }))
	await page.goto('/?streamURL=' + encodeURIComponent('https://twitch.tv/somechannel'))
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
}

test('keeps the video and the chat in separate frames with room between them', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('rjp-askFullscreen', 'false'))
	await openStream(page)
	const video = page.locator('#twitchVideo')
	const chat = page.locator('#twitchChat')
	await expect(chat).toHaveAttribute('src', 'https://www.twitch.tv/embed/somechannel/chat?parent=127.0.0.1&darkpopout')
	// Let the URL bar finish sliding.
	await page.waitForTimeout(2500)
	const [above, below] = [(await video.boundingBox())!, (await chat.boundingBox())!]
	const gap = Math.max(below.y - (above.y + above.height), below.x - (above.x + above.width))
	expect(gap).toBeGreaterThanOrEqual(3)
})

test('makes the player only once the full screen question is answered', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'only phones and tablets are asked')
	await openStream(page)
	await expect(page.getByRole('alertdialog')).toBeVisible()
	await page.waitForTimeout(500)
	expect(await made(page)).toBe(0)
	await page.getByRole('button', { name: 'Not now' }).click()
	await expect.poll(() => made(page)).toBe(1)
})

test('starts the video again once what covered it closes', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('rjp-askFullscreen', 'false'))
	await openStream(page)
	await expect.poll(() => plays(page)).toBe(1)
	const menu = page.locator('#menuButton')
	await expect(async () => {
		if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click()
		await page.locator('#settingsButton').click({ timeout: 2000 })
	}).toPass()
	// As Twitch does when something is put over it.
	await page.evaluate(() => ((window as unknown as { __paused: boolean }).__paused = true))
	await page.keyboard.press('Escape')
	await expect.poll(() => plays(page), { timeout: 5000 }).toBe(2)
})
