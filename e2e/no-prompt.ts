import type { Page } from '@playwright/test'

// A phone that opened the app from its home screen is not asked to go full screen,
// which keeps the question from covering the page in tests about other things.
export async function openAsInstalled(page: Page) {
	await page.addInitScript(() => {
		const matchMedia = window.matchMedia.bind(window)
		window.matchMedia = (query) => matchMedia(query.includes('display-mode') ? 'all' : query)
	})
}
