import { expect, test, type Page } from '@playwright/test'

import { BLOCKER_PROBE_URL } from '../src/lib/blocker'

/** The outside world stubbed out, with what `refused` matches not getting through. */
async function open(page: Page, refused?: string | RegExp) {
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	if (refused) await page.route(refused, (route) => route.abort('blockedbyclient'))
	await load(page)
}

async function load(page: Page) {
	await page.goto('/')
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
}

const warning = (page: Page) => page.getByRole('alertdialog', { name: 'Chat and follow may not work' })

test('warns of a blocker once the full screen question is answered', async ({ page, isMobile }) => {
	const probe = page.waitForEvent('requestfailed', (request) => request.url() === BLOCKER_PROBE_URL)
	await open(page, BLOCKER_PROBE_URL)
	await probe
	// Only phones and tablets are asked about full screen.
	if (isMobile) {
		await expect(page.locator('#fullscreenPrompt')).toBeVisible()
		await expect(page.locator('#blockerWarning')).toHaveCount(0)
		await page.getByRole('button', { name: 'Not now' }).click()
	}
	await expect(warning(page)).toContainText('you may not be able to chat or follow')

	// OK puts it away until the next load.
	await page.getByRole('button', { name: 'OK' }).click()
	await expect(warning(page)).toHaveCount(0)
	await load(page)
	if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
	await expect(warning(page)).toBeVisible()

	await page.getByRole('button', { name: "Don't show again" }).click()
	await expect(warning(page)).toHaveCount(0)
	await load(page)
	if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
	// Long enough for a probe to have answered, had one been made.
	await page.waitForTimeout(1000)
	await expect(warning(page)).toHaveCount(0)
})

for (const [name, refused] of [
	['nothing is blocked', undefined],
	['nothing outside can be reached', /^https?:\/\/(?!127\.0\.0\.1)/],
] as const) {
	test(`says nothing when ${name}`, async ({ page, isMobile }) => {
		await open(page, refused)
		if (isMobile) await page.getByRole('button', { name: 'Not now' }).click()
		await page.waitForTimeout(1000)
		await expect(page.getByRole('alertdialog')).toHaveCount(0)
	})
}
