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

test.describe('in Russian', () => {
	test.use({ locale: 'ru-RU' })

	test('makes the player only once the game site question is answered', async ({ page }) => {
		await page.addInitScript(() => localStorage.setItem('rjp-askFullscreen', 'false'))
		await openStream(page)
		await expect(page.locator('#gameSite')).toBeVisible()
		await page.waitForTimeout(500)
		expect(await made(page)).toBe(0)
		await page.locator('#gameSite button').click()
		await expect.poll(() => made(page)).toBe(1)
	})
})

for (const screen of [
	{ name: 'below the video', viewport: { width: 412, height: 860 }, side: 'height' as const, key: 'rjp-chatHeight' },
	{ name: 'beside the video', viewport: { width: 1180, height: 820 }, side: 'width' as const, key: 'rjp-chatWidth' },
]) {
	test.describe(`chat ${screen.name}`, () => {
		test.use({ viewport: screen.viewport })

		test('is resized by its divider, which never reaches the video', async ({ page }) => {
			await page.addInitScript(() => {
				localStorage.setItem('rjp-askFullscreen', 'false')
				// One pane at a time, so the stream has the whole screen.
				localStorage.setItem('rjp-activeView', 'swap')
			})
			await openStream(page)
			const divider = page.getByRole('separator', { name: 'Resize chat' })
			await expect(divider).toBeVisible()
			// The URL bar shows itself at first. Wait for it to close and finish sliding.
			await expect(page.locator('#menuButton')).toHaveAttribute('aria-expanded', 'false', { timeout: 10_000 })
			await page.waitForTimeout(1500)
			const box = async (selector: string) => (await page.locator(selector).boundingBox())!
			const size = async (selector: string) => Math.round((await box(selector))[screen.side])
			const clearance = async () => {
				const [video, handle] = [await box('#twitchVideo'), await box('#chatDivider')]
				return screen.side === 'width' ? handle.x - (video.x + video.width) : handle.y - (video.y + video.height)
			}
			const drag = async (to: number) => {
				const handle = await box('#chatDivider')
				const x = handle.x + handle.width / 2
				const y = handle.y + handle.height / 2
				await page.mouse.move(x, y)
				await page.mouse.down()
				await page.mouse.move(screen.side === 'width' ? to : x, screen.side === 'height' ? to : y, { steps: 5 })
				await page.mouse.up()
			}
			const start = { video: await size('#twitchVideo'), chat: await size('#twitchChat') }
			expect(await clearance()).toBeGreaterThanOrEqual(3)
			expect(await size('#chatDivider')).toBe(12)

			// Towards the video, as far as it goes.
			await drag(0)
			// Twitch stops a video smaller than this.
			const smallest = screen.side === 'width' ? 300 : 150
			await expect.poll(() => size('#twitchVideo')).toBe(smallest)
			expect(await clearance()).toBeGreaterThanOrEqual(3)

			// And away: beside it the chat stops at 160px; below it the video stops at its own shape.
			await drag(3000)
			if (screen.side === 'width') await expect.poll(() => size('#twitchChat')).toBe(160)
			else await expect.poll(() => size('#twitchVideo')).toBe(start.video)

			// Somewhere in between.
			await drag(screen.side === 'width' ? 700 : (await box('#twitchVideo')).y + 195)
			const chosen = await size('#twitchChat')
			expect(chosen).not.toBe(start.chat)
			await page.reload()
			await expect(divider).toBeVisible()
			await expect.poll(async () => Math.abs((await size('#twitchChat')) - chosen)).toBeLessThanOrEqual(2)

			// Tapped twice, it goes back to how it started.
			await divider.click()
			await divider.click()
			await expect.poll(() => size('#twitchChat')).toBe(start.chat)
			expect(await page.evaluate((key) => localStorage.getItem(key), screen.key)).toBeNull()
		})
	})
}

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
