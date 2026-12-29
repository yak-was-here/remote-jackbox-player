import { expect, type Page } from '@playwright/test'

/** A visit with no stream starts in Find. Tests about other things close it first. */
export async function closeFind(page: Page) {
	const find = page.getByRole('dialog', { name: 'Find a stream' })
	await expect(find).toBeVisible()
	await find.getByRole('button', { name: 'Close' }).click()
	await expect(find).toHaveCount(0)
}
