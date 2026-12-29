import { expect, test, type Page } from '@playwright/test'

import { closeFind } from './close-find'

/** The outside world stubbed out, in a browser that says it is Brave unless told otherwise. */
async function open(page: Page, brave = true) {
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	if (brave) await page.addInitScript(() => Object.defineProperty(navigator, 'brave', { value: {} }))
	await load(page)
}

async function load(page: Page) {
	await page.goto('/')
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
}

/** The menu may be open already, or have closed itself. */
async function openSettings(page: Page) {
	const menu = page.locator('#menuButton')
	await expect(async () => {
		if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click()
		await page.locator('#settingsButton').click({ timeout: 2000 })
	}).toPass()
}

const notice = (page: Page) => page.getByRole('alertdialog', { name: "Twitch sign-in can't finish in the Brave browser" })

test('tells a Brave user once, after the full screen question', async ({ page, isMobile }) => {
	await open(page)
	// Only phones and tablets are asked about full screen.
	if (isMobile) {
		await expect(page.locator('#fullscreenPrompt')).toBeVisible()
		await expect(page.locator('#braveNotice')).toHaveCount(0)
		await page.getByRole('button', { name: 'Not now' }).click()
	}
	await page.getByRole('button', { name: 'Ignore' }).click()
	await expect(notice(page)).toHaveCount(0)
	await load(page)
	if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
	await page.waitForTimeout(500)
	await expect(notice(page)).toHaveCount(0)
})

test('takes someone to the help, and does not come back', async ({ page, isMobile }) => {
	await open(page)
	if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
	await page.getByRole('button', { name: 'Fix it' }).click()
	await expect(page.getByRole('heading', { name: 'Stuck logging in to Twitch?' })).toBeInViewport()
	// Find waits behind the help, and is there once that is closed.
	await page.locator('#howTo').getByRole('button', { name: 'Close' }).click()
	await expect(page.getByRole('dialog', { name: 'Find a stream' })).toBeVisible()
	expect(await page.evaluate(() => localStorage.getItem('rjp-braveNotice'))).toBe('false')
})

test('can be brought back from the settings', async ({ page, isMobile }) => {
	await open(page)
	if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
	await page.getByRole('button', { name: 'Ignore' }).click()
	await closeFind(page)
	await openSettings(page)
	await page.locator('#showBraveNoticeButton').click()
	await expect(page.locator('#settings')).toHaveCount(0)
	await expect(notice(page)).toBeVisible()
	expect(await page.evaluate(() => localStorage.getItem('rjp-braveNotice'))).toBe('true')
	await page.getByRole('button', { name: 'Fix it' }).click()
	await expect(page.getByRole('heading', { name: 'Stuck logging in to Twitch?' })).toBeInViewport()
	expect(await page.evaluate(() => localStorage.getItem('rjp-braveNotice'))).toBe('false')
})

test('says nothing in other browsers', async ({ page, isMobile }) => {
	await open(page, false)
	if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
	await page.waitForTimeout(500)
	await expect(page.getByRole('alertdialog')).toHaveCount(0)
	await closeFind(page)
	await openSettings(page)
	await expect(page.locator('#settings')).toBeVisible()
	await expect(page.locator('#showBraveNoticeButton')).toHaveCount(0)
})
