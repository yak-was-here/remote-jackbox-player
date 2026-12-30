import { expect, test } from '@playwright/test'

import { closeFind } from './close-find'
import { openAsInstalled } from './no-prompt'

test.beforeEach(async ({ page }) => {
	await openAsInstalled(page)
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	await page.goto('/')
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
	await closeFind(page)
})

test('reaches the url field first with Tab', async ({ page }) => {
	await page.keyboard.press('Tab')
	await expect(page.locator('#streamURL')).toBeFocused()
})

test('clears the url with the clear button', async ({ page }) => {
	const clear = page.getByRole('button', { name: 'Clear stream URL' })
	await expect(clear).toHaveCount(0)
	await page.locator('#streamURL').fill('https://example.com/live')
	await expect(page.locator('#unknownStream')).toHaveCount(1)
	await clear.click()
	await expect(page.locator('#streamURL')).toHaveValue('')
	await expect(page.locator('#startPane')).toBeVisible()
	await expect(page).not.toHaveURL(/streamURL/)
})

test('says whether the menu is expanded', async ({ page }) => {
	const menu = page.locator('#menuButton')
	// With no stream to watch, it starts closed.
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	await menu.click()
	await expect(menu).toHaveAttribute('aria-expanded', 'true')
})
