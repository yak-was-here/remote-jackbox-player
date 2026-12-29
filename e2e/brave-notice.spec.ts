import { expect, test, type Page } from '@playwright/test'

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

const notice = (page: Page) => page.getByRole('alertdialog', { name: 'Chat and follow may not work in Brave' })

test('tells a Brave user once, after the full screen question', async ({ page, isMobile }) => {
	await open(page)
	// Only phones and tablets are asked about full screen.
	if (isMobile) {
		await expect(page.locator('#fullscreenPrompt')).toBeVisible()
		await expect(page.locator('#braveNotice')).toHaveCount(0)
		await page.getByRole('button', { name: 'Not now' }).click()
	}
	await page.getByRole('button', { name: 'OK' }).click()
	await expect(notice(page)).toHaveCount(0)
	await load(page)
	if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
	await page.waitForTimeout(500)
	await expect(notice(page)).toHaveCount(0)
})

test('takes someone to the help, and does not come back', async ({ page, isMobile }) => {
	await open(page)
	if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
	await page.getByRole('button', { name: 'Show me how' }).click()
	await expect(page.getByRole('heading', { name: 'Chat or follow not working?' })).toBeInViewport()
	expect(await page.evaluate(() => localStorage.getItem('rjp-braveNotice'))).toBe('false')
})

test('says nothing in other browsers', async ({ page, isMobile }) => {
	await open(page, false)
	if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
	await page.waitForTimeout(500)
	await expect(page.getByRole('alertdialog')).toHaveCount(0)
})
