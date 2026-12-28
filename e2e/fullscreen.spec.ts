import { expect, test, type Page } from '@playwright/test'

import { openAsInstalled } from './no-prompt'

async function openReadyPlayer(page: Page) {
	await page.goto('/')
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
}

test('asks a phone to go full screen on every load', async ({ page, isMobile }) => {
	await openReadyPlayer(page)
	const prompt = page.getByRole('alertdialog', { name: 'Play in full screen?' })
	if (!isMobile) {
		await expect(prompt).toHaveCount(0)
		return
	}
	await prompt.getByRole('button', { name: 'Full screen' }).click()
	await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true)
	// The URL field is still there to type in.
	await expect(prompt).toHaveCount(0)
	await expect(page.locator('#streamURL')).toBeInViewport()

	await page.reload()
	await expect(prompt).toBeVisible()
})

test('stays as it is after Not now, and asks again next load', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'only phones and tablets are asked')
	await openReadyPlayer(page)
	await page.getByRole('button', { name: 'Not now' }).click()
	await expect(page.getByRole('alertdialog')).toHaveCount(0)
	expect(await page.evaluate(() => document.fullscreenElement)).toBeNull()
	await page.reload()
	await expect(page.getByRole('alertdialog', { name: 'Play in full screen?' })).toBeVisible()
})

test('does not ask when opened from a home screen', async ({ page }) => {
	await openAsInstalled(page)
	await openReadyPlayer(page)
	await expect(page.getByRole('alertdialog')).toHaveCount(0)
})
