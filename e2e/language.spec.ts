import { expect, test, type Page } from '@playwright/test'

import { MESSAGES } from '../src/i18n/messages'
import { openAsInstalled } from './no-prompt'

const { en, es, de, fr, ru } = MESSAGES

const embedStub = `window.Twitch={Embed:class{constructor(id){document.getElementById(id).appendChild(document.createElement('iframe'))}addEventListener(){}getPlayer(){return{play(){},isPaused(){return false}}}}};window.Twitch.Embed.VIDEO_READY='ready'`

/** React reports a page it could not match to the server's as a hydration error. */
let problems: string[] = []

test.beforeEach(async ({ page }) => {
	problems = []
	page.on('pageerror', (error) => problems.push(String(error)))
	page.on('console', (message) => {
		if (message.type() === 'error') problems.push(message.text())
	})
	await openAsInstalled(page)
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	await page.route('https://embed.twitch.tv/embed/v1.js', (route) => route.fulfill({ contentType: 'application/javascript', body: embedStub }))
})

test.afterEach(() => {
	expect(problems.filter((problem) => /hydrat/i.test(problem))).toEqual([])
})

async function ready(page: Page) {
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
}

async function openReady(page: Page, path = '/') {
	await page.goto(path)
	await ready(page)
}

async function fromMenu(page: Page, button: string) {
	const menu = page.locator('#menuButton')
	await expect(async () => {
		if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click()
		await page.locator(button).click({ timeout: 2000 })
	}).toPass()
}

async function closed(page: Page, selector: string) {
	await expect(page.locator(selector)).toHaveCount(0)
}

/** Closes something just opened. Until it has focus and has finished opening, Escape can still reach what is under it. */
async function escape(page: Page, selector: string) {
	await expect(page.locator(`${selector}:focus-within`)).toHaveCount(1)
	await page.locator(selector).evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)))
	await page.keyboard.press('Escape')
	await closed(page, selector)
}

const list = '[data-slot="select-content"]'

async function pickLanguage(page: Page, name: string) {
	await page.locator('#languageSelect').click()
	await page.getByRole('option', { name }).click()
	await closed(page, list)
}

const stored = (page: Page, key: string) => page.evaluate((name) => localStorage.getItem(name), key)
const cookie = async (page: Page) => (await page.context().cookies()).find((item) => item.name === 'rjp-language')?.value

/** The server's HTML with its apostrophes as written. */
const readable = (html: string) => html.replaceAll('&#x27;', "'")

test('renders the language the browser asks for', async ({ request }) => {
	const headers = { 'Accept-Language': 'fr-CH, fr;q=0.9, en;q=0.8' }
	const response = await request.get('/', { headers })
	const html = readable(await response.text())
	expect(html).toContain('<html lang="fr"')
	expect(html).toContain('<meta name="rjp-locale" content="fr"')
	expect(html).toContain(fr['start.intro'])
	expect(response.headers().vary).toContain('Accept-Language')
	// The head stays English, for one share card and one search result.
	expect(html).toContain(`<meta property="og:description" content="${en['howTo.summary']}"`)

	const missing = await request.get('/nothing-here', { headers })
	expect(missing.status()).toBe(404)
	expect(readable(await missing.text())).toContain(fr['notFound.title'])
})

test.describe('on a German device', () => {
	test.use({ locale: 'de-DE' })

	test('starts in German', async ({ page }) => {
		await openReady(page)
		await expect(page.locator('html')).toHaveAttribute('lang', 'de')
		await expect(page.locator('#startPane')).toContainText(de['start.intro'])
		await expect.poll(() => cookie(page)).toBe('de')
		// Following the device is not a choice to remember.
		expect(await stored(page, 'rjp-language')).toBeNull()
	})

	test('goes back to German on reset', async ({ page }) => {
		await openReady(page)
		await fromMenu(page, '#settingsButton')
		await pickLanguage(page, 'Français')
		await expect(page.locator('#startPane')).toContainText(fr['start.intro'])
		await page.locator('#resetSettingsButton').click()
		await page.getByRole('alertdialog').getByRole('button', { name: fr['settings.resetConfirm'], exact: true }).click()
		await expect(page.locator('#startPane')).toContainText(de['start.intro'])
		await expect(page.locator('#languageSelect')).toContainText('Deutsch')
		expect(await stored(page, 'rjp-language')).toBeNull()
		await expect.poll(() => cookie(page)).toBe('de')
	})

	test('leaves no English on the screen', async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(navigator, 'brave', { value: {} })
			localStorage.setItem('rjp-twitchAuthToken', 'token')
		})
		await stubTwitch(page)
		// Every English message that German words differently. Ones with something filled in are not matched.
		const english = new Set(
			(Object.keys(en) as Array<keyof typeof en>).flatMap((key) => {
				const message = en[key]
				return typeof message === 'string' && !/[{<]/.test(message) && message !== de[key] ? [message] : []
			}),
		)
		const check = async (where: string) => {
			const shown = await page.evaluate(() => {
				const found: string[] = []
				const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
				while (walker.nextNode()) {
					if (!walker.currentNode.parentElement?.closest('noscript, script, style')) found.push(walker.currentNode.textContent ?? '')
				}
				for (const element of document.body.querySelectorAll('*')) {
					for (const name of ['aria-label', 'title', 'placeholder', 'alt', 'aria-valuetext']) found.push(element.getAttribute(name) ?? '')
				}
				return found.map((text) => text.trim()).filter((text) => text !== '')
			})
			expect(shown.length, where).toBeGreaterThan(5)
			expect(shown.filter((text) => english.has(text)), where).toEqual([])
		}

		await openReady(page)
		await expect(page.locator('#braveNotice')).toBeVisible()
		await check('Brave notice')
		await page.locator('#braveNotice [data-slot="alert-dialog-action"]').click()
		await expect(page.locator('#braveNotice')).toHaveCount(0)

		// A phone closes the menu shortly after load, which this waits out.
		await page.waitForTimeout(1500)
		const menu = page.locator('#menuButton')
		if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click()
		await expect(page.getByRole('tooltip').first()).toBeAttached()
		await check('menu')

		await fromMenu(page, '#howToButton')
		await expect(page.locator('#howTo')).toBeVisible()
		await check('How to play')
		await escape(page, '#howTo')

		await fromMenu(page, '#findStreamButton')
		await expect(page.locator('#find .findStream').first()).toBeVisible()
		await check('Find')
		await page.locator('#languageFilterButton').click()
		await expect(page.getByRole('menu')).toBeVisible()
		await check('Find languages')
		await escape(page, '[role="menu"]')
		await page.locator('#sortSelect').click()
		await expect(page.locator(list)).toBeVisible()
		await check('Find sort')
		await escape(page, list)
		await escape(page, '#find')

		await fromMenu(page, '#settingsButton')
		await check('Settings')
		await page.locator('#resetSettingsButton').click()
		await expect(page.getByRole('alertdialog')).toBeVisible()
		await check('Reset settings')
		await escape(page, '[role="alertdialog"]')
		await page.locator('#layoutSelect').click()
		await expect(page.locator(list)).toBeVisible()
		await check('layouts')
		await page.getByRole('option', { name: de['settings.layoutSplit'] }).click()
		await closed(page, list)
		await escape(page, '#settings')

		await fromMenu(page, '#reloadButton')
		await expect(page.locator('#reload')).toBeVisible()
		await check('reload')
	})
})

test.describe('on a Russian device', () => {
	test.use({ locale: 'ru-RU' })

	test('starts in Russian and counts viewers the Russian way', async ({ page }) => {
		await stubTwitch(page)
		await page.addInitScript(() => {
			localStorage.setItem('rjp-twitchAuthToken', 'token')
			localStorage.setItem('rjp-findGrouping', 'all')
			localStorage.setItem('rjp-findLanguages', 'any')
		})
		await openReady(page)
		await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
		await expect(page.locator('#startPane')).toContainText(ru['start.intro'])
		await fromMenu(page, '#findStreamButton')
		const all = page.locator('#allStreams')
		await expect(all).toContainText('3 зрителя')
		await all.getByRole('button', { name: ru['find.nextPage'] }).click()
		await expect(all).toContainText('40 зрителей')
	})
})

test.describe('on a device in a language the app does not have', () => {
	test.use({ locale: 'pt-BR' })

	test('starts in English', async ({ page }) => {
		await openReady(page)
		await expect(page.locator('html')).toHaveAttribute('lang', 'en')
		await expect(page.locator('#startPane')).toContainText(en['start.intro'])
	})
})

test('changes language at once, and renders it from the next load', async ({ page }) => {
	await openReady(page)
	await fromMenu(page, '#settingsButton')
	await expect(page.locator('#languageSelect')).toContainText('Device (English)')
	await pickLanguage(page, 'Español')

	await expect(page.locator('html')).toHaveAttribute('lang', 'es')
	await expect(page.locator('#settings')).toContainText(es['settings.title'])
	await expect(page.locator('#startPane')).toContainText(es['start.intro'])
	expect(await stored(page, 'rjp-language')).toBe('es')
	await expect.poll(() => cookie(page)).toBe('es')

	const response = await page.reload()
	expect(await response!.text()).toContain('<html lang="es"')
	await ready(page)
	await expect(page.locator('#startPane')).toContainText(es['start.intro'])
})

test('keeps the stream and the game loaded when the language changes', async ({ page }) => {
	await openReady(page, '/?streamURL=https%3A%2F%2Ftwitch.tv%2Fsomechannel')
	const chat = page.locator('#twitchChat')
	await expect(chat).toHaveAttribute('title', en['pane.chatFrame'])
	// A frame that is made again loses the mark.
	for (const frame of ['#twitchChat', '#gameFrame']) await page.locator(frame).evaluate((element) => element.setAttribute('data-first', ''))

	await fromMenu(page, '#settingsButton')
	await pickLanguage(page, 'Deutsch')
	await expect(chat).toHaveAttribute('title', de['pane.chatFrame'])
	await expect(page.locator('#twitchChat[data-first]')).toHaveCount(1)
	await expect(page.locator('#gameFrame[data-first]')).toHaveCount(1)
})

const live = (login: string, language: string, viewers: number) => ({
	id: `id-${login}`,
	user_id: `user-${login}`,
	user_login: login,
	user_name: login,
	game_id: '493174',
	game_name: 'Jackbox Party Packs',
	type: 'live',
	title: `${login} is playing`,
	viewer_count: viewers,
	started_at: '2027-01-01T00:00:00Z',
	language,
	thumbnail_url: 'https://static-cdn.jtvnw.net/{width}x{height}.jpg',
	tags: [],
	is_mature: false,
})

const streams = [live('english', 'en', 40), live('german', 'de', 20), live('french', 'fr', 3)]

/** Twitch, with those three live and the English one followed. */
async function stubTwitch(page: Page) {
	await page.route('https://id.twitch.tv/oauth2/validate', (route) =>
		route.fulfill({ json: { client_id: 'x', login: 'someone', user_id: '1', scopes: ['user:read:follows'], expires_in: 3600 } }),
	)
	await page.route('https://api.twitch.tv/helix/streams**', (route) => {
		const followed = new URL(route.request().url()).pathname.endsWith('/followed')
		return route.fulfill({ json: { data: followed ? [streams[0]] : streams, pagination: {} } })
	})
}

async function signedIn(page: Page) {
	await stubTwitch(page)
	await page.addInitScript(() => {
		localStorage.setItem('rjp-twitchAuthToken', 'token')
		if (sessionStorage.getItem('grouped')) return
		sessionStorage.setItem('grouped', 'true')
		localStorage.setItem('rjp-findGrouping', 'all')
	})
	await openReady(page)
	await fromMenu(page, '#findStreamButton')
}

/** Every channel in the list of all streams, turning its pages. */
async function listed(page: Page) {
	const all = page.locator('#allStreams')
	const names = () => all.locator('.findStream').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-stream-name')))
	await expect(all.locator('.findStream').first()).toBeVisible()
	const previous = all.getByRole('button', { name: en['find.previousPage'] })
	while ((await previous.count()) > 0 && (await previous.isEnabled())) await previous.click()
	const found = await names()
	const next = all.getByRole('button', { name: en['find.nextPage'] })
	while ((await next.count()) > 0 && (await next.isEnabled())) {
		await next.click()
		found.push(...(await names()))
	}
	return found
}

const option = (page: Page, name: string) => page.getByRole('menuitemcheckbox', { name, exact: true })

test('lists streams in the app language until others are picked', async ({ page }) => {
	await signedIn(page)
	const trigger = page.locator('#languageFilterButton')
	await expect(trigger).toHaveText('English')
	expect(await listed(page)).toEqual(['english'])

	await trigger.click()
	await option(page, 'Any language').click()
	// The menu stays open for more picks.
	await expect(option(page, 'Any language')).toBeChecked()
	await expect(option(page, 'English')).not.toBeChecked()
	await option(page, 'German').click()
	await expect(option(page, 'Any language')).not.toBeChecked()
	await option(page, 'French').click()
	await expect(option(page, 'German')).toBeChecked()
	await escape(page, '[role="menu"]')
	await expect(trigger).toHaveAttribute('aria-label', 'Stream language: German, French')
	expect(await listed(page)).toEqual(['french', 'german'])
	// Followed channels are filtered too.
	await expect(page.locator('#followedStreams')).toContainText('None of them are playing a Jackbox game in German or French.')

	await trigger.click()
	await option(page, 'Any language').click()
	await expect(option(page, 'German')).not.toBeChecked()
	await expect(option(page, 'French')).not.toBeChecked()
	await escape(page, '[role="menu"]')
	expect(await listed(page)).toEqual(['french', 'german', 'english'])

	await trigger.click()
	await option(page, 'German').click()
	await escape(page, '[role="menu"]')
	await page.reload()
	await ready(page)
	await fromMenu(page, '#findStreamButton')
	await expect(trigger).toHaveText('German')
	expect(await listed(page)).toEqual(['german'])

	// The French stream has few enough viewers to be preferred, but it is not listed.
	await page.locator('#pickStreamButton').click()
	await expect(page).toHaveURL(/twitch\.tv%2Fgerman/)
})

test('offers every language when the picked ones have no streams, and reset follows the app again', async ({ page }) => {
	await page.addInitScript(() => {
		if (!sessionStorage.getItem('grouped')) localStorage.setItem('rjp-findLanguages', 'it')
	})
	await signedIn(page)
	await expect(page.locator('#find')).toContainText('No Jackbox streams in Italian are live right now.')
	await expect(page.locator('#pickStreamButton')).toBeDisabled()
	await page.locator('#anyLanguageButton').click()
	expect(await listed(page)).toEqual(['french', 'german', 'english'])
	await expect(page.locator('#pickStreamButton')).toBeEnabled()

	// The last page button clicked is disabled now, so nothing in the dialog has focus.
	await page.keyboard.press('Escape')
	await closed(page, '#find')
	await fromMenu(page, '#settingsButton')
	await page.locator('#resetSettingsButton').click()
	await page.getByRole('alertdialog').getByRole('button', { name: 'Reset', exact: true }).click()
	await closed(page, '[role="alertdialog"]')
	await page.locator('#settings').getByRole('button', { name: 'Close' }).click()
	await closed(page, '#settings')
	await fromMenu(page, '#findStreamButton')
	await expect(page.locator('#languageFilterButton')).toHaveText('English')
	expect(await stored(page, 'rjp-findLanguages')).toBeNull()
})

test('says what went wrong with Twitch in the app language', async ({ page }) => {
	await signedIn(page)
	await expect(page.locator('#allStreams .findStream').first()).toBeVisible()
	await page.route('https://api.twitch.tv/helix/streams**', (route) => route.fulfill({ status: 500, body: '' }))
	await escape(page, '#find')
	await fromMenu(page, '#settingsButton')
	await pickLanguage(page, 'Deutsch')
	await escape(page, '#settings')
	await fromMenu(page, '#findStreamButton')
	await expect(page.locator('#findBody').getByRole('alert')).toHaveText(de['twitchError.failed'].replace('{status}', '500'))
})
