import { expect, test, type Page } from '@playwright/test'

import { closeFind } from './close-find'
import { openAsInstalled } from './no-prompt'

test.beforeEach(async ({ page }) => {
	await openAsInstalled(page)
	for (const site of ['https://jackbox.tv/**', 'https://jackbox.fun/**', 'https://jackbox.ru/**']) {
		await page.route(site, (route) => route.fulfill({ contentType: 'text/html', body: 'game' }))
	}
})

// The first load compiles on the dev server, which can take a while when tests run side by side.
async function ready(page: Page) {
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
}

const question = (page: Page) => page.locator('#gameSite')
const game = (page: Page) => page.locator('#gameFrame')

test.describe('in Russian', () => {
	test.use({ locale: 'ru-RU' })

	test('asks once which site to play on, with jackbox.fun picked, before anything else', async ({ page }) => {
		await page.goto('/')
		await ready(page)
		await expect(question(page)).toBeVisible()
		await expect(page.getByRole('radio', { name: 'jackbox.fun (неофициальный)' })).toBeChecked()
		// No game loads and Find waits while the question is open.
		await expect(game(page)).not.toHaveAttribute('src')
		await expect(page.getByRole('dialog', { name: 'Найти стрим' })).toHaveCount(0)

		// It takes an answer.
		await page.keyboard.press('Escape')
		await expect(question(page)).toBeVisible()

		await question(page).getByRole('button', { name: 'Продолжить' }).click()
		await expect(question(page)).toHaveCount(0)
		await expect(game(page)).toHaveAttribute('src', 'https://jackbox.fun/')
		await expect(game(page)).toHaveAttribute('sandbox', /allow-scripts/)
		await expect(game(page)).not.toHaveAttribute('sandbox', /allow-top-navigation/)
		await expect(page.getByRole('dialog', { name: 'Найти стрим' })).toBeVisible()

		await page.reload()
		await ready(page)
		await expect(page.getByRole('dialog', { name: 'Найти стрим' })).toBeVisible()
		await expect(question(page)).toHaveCount(0)
		await expect(game(page)).toHaveAttribute('src', 'https://jackbox.fun/')
	})

	test('keeps the official site when that is picked, and Settings can change it', async ({ page }) => {
		await page.goto('/')
		await ready(page)
		await page.getByRole('radio', { name: 'jackbox.tv (официальный)' }).check()
		await question(page).getByRole('button', { name: 'Продолжить' }).click()
		await expect(game(page)).toHaveAttribute('src', 'https://jackbox.tv/')
		await expect(game(page)).not.toHaveAttribute('sandbox')

		await page.getByRole('dialog', { name: 'Найти стрим' }).getByRole('button', { name: 'Закрыть' }).click()
		await page.getByRole('button', { name: 'Открыть меню' }).click()
		await page.getByRole('button', { name: 'Настройки' }).click()
		const site = page.locator('#gameSiteSelect')
		await expect(site).toHaveText('jackbox.tv (официальный)')
		for (const name of ['ru', 'fun']) {
			await site.click()
			await page.getByRole('option', { name: `jackbox.${name} (неофициальный)` }).click()
			await expect(game(page)).toHaveAttribute('src', `https://jackbox.${name}/`)
			await expect(game(page)).toHaveAttribute('sandbox', /allow-scripts/)
			await expect(game(page)).not.toHaveAttribute('sandbox', /allow-top-navigation/)
		}

		// Any other language plays on the official site and has no choice of another.
		await page.locator('#languageSelect').click()
		await page.getByRole('option', { name: 'English' }).click()
		await expect(game(page)).toHaveAttribute('src', 'https://jackbox.tv/')
		await expect(page.locator('#gameSiteSelect')).toHaveCount(0)
	})

	test('offers jackbox.ru, and remembers it', async ({ page }) => {
		await page.goto('/')
		await ready(page)
		await page.getByRole('radio', { name: 'jackbox.ru (неофициальный)' }).check()
		await question(page).getByRole('button', { name: 'Продолжить' }).click()
		await expect(game(page)).toHaveAttribute('src', 'https://jackbox.ru/')

		await page.reload()
		await ready(page)
		await expect(game(page)).toHaveAttribute('src', 'https://jackbox.ru/')
		await expect(question(page)).toHaveCount(0)
	})
})

test('asks only once Russian is picked, on top of Settings', async ({ page }) => {
	await page.goto('/')
	await ready(page)
	await closeFind(page)
	await expect(question(page)).toHaveCount(0)
	await expect(game(page)).toHaveAttribute('src', 'https://jackbox.tv/')

	await page.getByRole('button', { name: 'Open menu' }).click()
	await page.getByRole('button', { name: 'Settings' }).click()
	await expect(page.locator('#gameSiteSelect')).toHaveCount(0)
	// A game that is already loaded stays while the question is open.
	await game(page).evaluate((frame) => (frame.dataset.first = 'true'))
	await page.locator('#languageSelect').click()
	await page.getByRole('option', { name: 'Русский' }).click()
	await expect(question(page)).toBeVisible()
	await expect(game(page)).toHaveAttribute('data-first', 'true')

	await question(page).getByRole('button', { name: 'Продолжить' }).click()
	await expect(question(page)).toHaveCount(0)
	await expect(page.locator('#gameSiteSelect')).toHaveText('jackbox.fun (неофициальный)')
	await expect(game(page)).toHaveAttribute('src', 'https://jackbox.fun/')

	// Resetting goes back to the device's language, and forgets the answer.
	await page.locator('#resetSettingsButton').click()
	await page.getByRole('alertdialog').getByRole('button', { name: 'Сбросить' }).click()
	await expect(game(page)).toHaveAttribute('src', 'https://jackbox.tv/')
	expect(await page.evaluate(() => localStorage.getItem('rjp-gameSite'))).toBeNull()
})
