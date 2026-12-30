import { expect, test, type Page } from '@playwright/test'

import { closeFind } from './close-find'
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

test('starts the countdown on the labels once the question is answered', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'only phones and tablets are asked')
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	await page.goto('/?streamURL=https%3A%2F%2Ftwitch.tv%2Fjackboxplay')
	const prompt = page.getByRole('alertdialog', { name: 'Play in full screen?' })
	await expect(prompt).toBeVisible({ timeout: 15_000 })
	// Longer than the labels stay up.
	await page.waitForTimeout(3500)
	await page.getByRole('button', { name: 'Not now' }).click()
	await expect(page.getByRole('tooltip', { name: 'Find', exact: true })).toBeVisible()
	await expect(page.locator('#menuButton')).toHaveAttribute('aria-expanded', 'false', { timeout: 10_000 })
})

test('does not ask when opened from a home screen', async ({ page }) => {
	await openAsInstalled(page)
	await openReadyPlayer(page)
	await expect(page.getByRole('alertdialog')).toHaveCount(0)
})

test('stays quiet after Never, until the setting is turned back on', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'only phones and tablets are asked')
	await openReadyPlayer(page)
	const prompt = page.getByRole('alertdialog', { name: 'Play in full screen?' })
	await prompt.getByRole('button', { name: 'Never' }).click()
	await expect(prompt).toHaveCount(0)
	await page.reload()
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/)
	await expect(prompt).toHaveCount(0)
	await closeFind(page)

	const menu = page.locator('#menuButton')
	await expect(async () => {
		if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click()
		await page.locator('#settingsButton').click({ timeout: 2000 })
	}).toPass()
	const ask = page.getByRole('switch', { name: 'Ask to play in full screen' })
	await expect(ask).not.toBeChecked()
	await ask.click()
	await page.reload()
	await expect(prompt).toBeVisible()
})

test('asks again after Never once settings are reset', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'only phones and tablets are asked')
	await openReadyPlayer(page)
	const prompt = page.getByRole('alertdialog', { name: 'Play in full screen?' })
	await prompt.getByRole('button', { name: 'Never' }).click()
	await expect(prompt).toHaveCount(0)
	await closeFind(page)

	const menu = page.locator('#menuButton')
	await expect(async () => {
		if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click()
		await page.locator('#settingsButton').click({ timeout: 2000 })
	}).toPass()
	await page.locator('#resetSettingsButton').click()
	await page.getByRole('alertdialog', { name: 'Reset settings?' }).getByRole('button', { name: 'Reset', exact: true }).click()
	await expect(page.getByRole('switch', { name: 'Ask to play in full screen' })).toBeChecked()

	await page.reload()
	await expect(prompt).toBeVisible()
})
