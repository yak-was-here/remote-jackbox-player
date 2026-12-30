import { expect, test, type Page } from '@playwright/test'

import { pageSizeFor } from '../src/lib/paging'
import { openAsInstalled } from './no-prompt'

const live = (login: string, viewers: number, gameId = '493174', gameName = 'Jackbox Party Packs') => ({
	id: `id-${login}`,
	user_id: `user-${login}`,
	user_login: login,
	user_name: login,
	game_id: gameId,
	game_name: gameName,
	type: 'live',
	title: `${login} is playing`,
	viewer_count: viewers,
	started_at: '2027-01-01T00:00:00Z',
	language: 'en',
	thumbnail_url: `https://static-cdn.jtvnw.net/${login}-{width}x{height}.jpg`,
	tags: [],
	is_mature: false,
})

const streams = [live('crowded', 90), live('quiet', 3), live('quips', 20, '490414', 'Quiplash'), live('friend', 40)]

/**
 * Twitch, with someone signed in who follows one of the live channels. Most tests read the one long
 * list, so All is picked for them unless `showAll` is false.
 */
async function signIn(page: Page, followed = [live('friend', 40), live('other', 1, '1', 'Chess')], showAll = true) {
	if (showAll) {
		await page.addInitScript(() => {
			if (sessionStorage.getItem('grouped')) return
			sessionStorage.setItem('grouped', 'true')
			localStorage.setItem('rjp-findGrouping', 'all')
		})
	}
	const asked: URL[] = []
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	await page.route('https://id.twitch.tv/oauth2/validate', (route) =>
		route.fulfill({ json: { client_id: 'x', login: 'someone', user_id: '1', scopes: ['user:read:follows'], expires_in: 3600 } }),
	)
	await page.route('https://api.twitch.tv/helix/streams**', (route) => {
		const url = new URL(route.request().url())
		if (url.pathname.endsWith('/followed')) return route.fulfill({ json: { data: followed, pagination: {} } })
		asked.push(url)
		const games = url.searchParams.getAll('game_id')
		return route.fulfill({ json: { data: streams.filter((stream) => games.includes(stream.game_id)), pagination: {} } })
	})
	await page.addInitScript(() => localStorage.setItem('rjp-twitchAuthToken', 'token'))
	return asked
}

async function openFind(page: Page, anyViewers = true) {
	await page.goto('/')
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
	// A visit with no stream starts in Find.
	await expect(page.getByRole('dialog', { name: 'Find a stream' })).toBeVisible()
	if (anyViewers) await filterViewers(page, 'Any viewer count')
}

const names = (page: Page, within: string) => page.locator(`${within} .findStream`).evaluateAll((rows) => rows.map((row) => row.getAttribute('data-stream-name')))

/** Every name in a list, turning its pages. */
async function allNames(page: Page, section: string) {
	const next = page.locator(section).getByRole('button', { name: 'Next page' })
	await expect(page.locator(`${section} .findStream`).first()).toBeVisible()
	const found = await names(page, section)
	while ((await next.count()) > 0 && (await next.isEnabled())) {
		await next.click()
		found.push(...(await names(page, section)))
	}
	return found
}

test.beforeEach(async ({ page }) => {
	await openAsInstalled(page)
})

test('lists followed channels first, then everyone, all together or by game', async ({ page }) => {
	const asked = await signIn(page)
	await openFind(page)

	await expect(page.locator('#followedStreams .findStream')).toHaveCount(1)
	// A followed channel is in the full list too.
	expect(await allNames(page, '#allStreams')).toEqual(['quiet', 'quips', 'friend', 'crowded'])

	await page.getByRole('button', { name: 'By game' }).click()
	await expect(page.locator('#find h3')).toHaveText(['Channels you follow', 'Jackbox Party Packs', 'Quiplash'])
	expect(await allNames(page, '#game-493174')).toEqual(['quiet', 'friend', 'crowded'])
	expect(await allNames(page, '#game-490414')).toEqual(['quips'])

	// The Naughty Pack is not asked for while its setting is off.
	expect(asked[0].searchParams.getAll('game_id')).not.toContain('1723362790')
})

test('asks for the Naughty Pack once its setting is on', async ({ page }) => {
	const asked = await signIn(page)
	await page.addInitScript(() => localStorage.setItem('rjp-includeNaughtyPack', 'true'))
	await openFind(page)
	await expect(page.locator('#allStreams .findStream').first()).toBeVisible()
	expect(asked[0].searchParams.getAll('game_id')).toContain('1723362790')
})

test('opens the clicked stream in the stream pane', async ({ page }) => {
	await signIn(page)
	await openFind(page)
	await page.locator('[data-stream-name="quips"]').click()
	await expect(page.getByRole('dialog')).toHaveCount(0)
	await expect(page).toHaveURL(/streamURL=https%3A%2F%2Ftwitch\.tv%2Fquips/)
})

/** Chooses from the viewer filter. */
async function filterViewers(page: Page, name: string) {
	await page.getByRole('combobox', { name: 'Filter by viewers' }).click()
	await page.getByRole('option', { name }).click()
	// The list is redrawn along with this.
	await expect(page.getByRole('combobox', { name: 'Filter by viewers' })).toHaveText(name)
}

test('starts under 8 viewers, remembers the pick, and filters the list and the random join alike', async ({ page }) => {
	await signIn(page)
	await openFind(page, false)
	const filter = page.getByRole('combobox', { name: 'Filter by viewers' })
	await expect(filter).toHaveText('Under 8 viewers')
	await expect(page.locator('#pickStreamButton')).toHaveText('Join random stream')
	await expect(page.locator('#followedStreams')).toContainText('Filters may hide some channels you follow.')
	expect(await names(page, '#allStreams')).toEqual(['quiet'])
	await expect(page.locator('#followedStreams')).toContainText('None of them have under 8 viewers.')

	await filterViewers(page, 'Any viewer count')
	await expect(page.locator('#pickStreamButton')).toHaveText('Join random stream')
	await expect(page.locator('#followedStreams')).not.toContainText('Filters may hide')
	await openFind(page, false)
	await expect(filter).toHaveText('Any viewer count')
	await filterViewers(page, 'Under 4 viewers')
	await page.locator('#pickStreamButton').click()
	await expect(page.getByRole('dialog')).toHaveCount(0)
	await expect(page).toHaveURL(/twitch\.tv%2Fquiet/)
})

test('puts every filter back with the reset button, and forgets the saved ones', async ({ page }) => {
	await signIn(page, undefined, false)
	await openFind(page, false)
	const viewers = page.getByRole('combobox', { name: 'Filter by viewers' })
	const sort = page.getByRole('combobox', { name: 'Sort streams' })
	const language = page.locator('#languageFilterButton')
	const byGame = page.getByRole('button', { name: 'By game' })
	await filterViewers(page, 'Under 4 viewers')
	await page.getByRole('button', { name: 'All', exact: true }).click()
	await sort.click()
	await page.getByRole('option', { name: 'Name: Z to A' }).click()
	await language.click()
	await page.getByRole('menuitemcheckbox', { name: 'Any language' }).click()
	await page.keyboard.press('Escape')
	await expect(language).toHaveText('Any language')

	const reset = page.getByRole('button', { name: 'Reset filters' })
	await expect(reset).toHaveText('')
	await reset.click()
	const expectDefaults = async () => {
		await expect(viewers).toHaveText('Under 8 viewers')
		await expect(sort).toContainText('Viewers: low to high')
		await expect(language).toHaveText('English')
		await expect(byGame).toHaveAttribute('aria-pressed', 'true')
	}
	await expectDefaults()
	const saved = () => page.evaluate(() => ['rjp-findViewers', 'rjp-findLanguages', 'rjp-findSort', 'rjp-findGrouping'].filter((key) => localStorage.getItem(key) !== null))
	expect(await saved()).toEqual([])
	await openFind(page, false)
	await expectDefaults()
})

test('leaves out low-quality channels until the setting is turned off', async ({ page }) => {
	const rerun = { ...live('cpt_meticulous', 2), user_id: '180833069' }
	await signIn(page, [rerun])
	await page.route('https://api.twitch.tv/helix/streams?**', (route) => route.fulfill({ json: { data: [rerun, live('quiet', 3)], pagination: {} } }))
	await openFind(page)
	await expect.poll(() => allNames(page, '#allStreams')).toEqual(['quiet'])
	await expect(page.locator('#followedStreams .findStream')).toHaveCount(0)
	await expect(page.locator('#followedStreams')).toContainText('None of them match the filters.')

	await page.keyboard.press('Escape')
	await expect(page.getByRole('dialog')).toHaveCount(0)
	const menu = page.locator('#menuButton')
	/** The menu can close itself between being checked and being used, so try both together. */
	const fromMenu = (button: string) =>
		expect(async () => {
			if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click()
			await page.locator(button).click({ timeout: 2000 })
		}).toPass()
	await fromMenu('#settingsButton')
	const toggle = page.getByRole('switch', { name: 'Low-quality stream filter' })
	await expect(toggle).toBeChecked()
	await toggle.click()
	await expect(toggle).not.toBeChecked()

	// The choice is kept over a reload.
	await openFind(page)
	await expect.poll(() => allNames(page, '#allStreams')).toEqual(['cpt_meticulous', 'quiet'])
	await expect(page.locator('#followedStreams .findStream')).toHaveCount(1)
})

test('offers every viewer count again when the filter leaves nothing', async ({ page }) => {
	await signIn(page)
	await page.route('https://api.twitch.tv/helix/streams**', (route) => route.fulfill({ json: { data: [live('crowded', 90)], pagination: {} } }))
	await openFind(page)
	await filterViewers(page, 'Under 4 viewers')
	await expect(page.locator('#find')).toContainText('No Jackbox streams under 4 viewers right now.')
	await expect(page.locator('#pickStreamButton')).toBeDisabled()
	await page.getByRole('button', { name: 'Show any viewer count' }).click()
	await expect(page.locator('#allStreams .findStream').first()).toBeVisible()
	await expect(page.locator('#pickStreamButton')).toBeEnabled()
})

test('says when no followed channel is playing', async ({ page }) => {
	await signIn(page, [])
	await openFind(page)
	await expect(page.locator('#followedStreams')).toContainText('None of them are playing a Jackbox game.')
})

test('offers to connect Twitch before there is anything to list', async ({ page }) => {
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	// Signed out, there is no filter to lift.
	await openFind(page, false)
	await expect(page.locator('#findConnectButton')).toBeVisible()
	await expect(page.locator('#pickStreamButton')).toHaveCount(0)
})

test('no longer drops a list down from the stream URL field', async ({ page }) => {
	await signIn(page)
	await page.goto('/')
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
	await expect(page.locator('#streamURL')).toHaveAttribute('placeholder', 'Enter a stream URL')
	await expect(page.locator('#followedStreamsList')).toHaveCount(0)
})

test('sorts by viewers or name, either way round', async ({ page }) => {
	await signIn(page)
	await openFind(page)
	const sort = page.getByRole('combobox', { name: 'Sort streams' })
	await expect(sort).toContainText('Viewers: low to high')
	for (const [option, order] of [
		['Viewers: high to low', ['crowded', 'friend', 'quips', 'quiet']],
		['Name: A to Z', ['crowded', 'friend', 'quiet', 'quips']],
		['Name: Z to A', ['quips', 'quiet', 'friend', 'crowded']],
		['Viewers: low to high', ['quiet', 'quips', 'friend', 'crowded']],
	] as const) {
		await sort.click()
		await page.getByRole('option', { name: option }).click()
		await expect(page.locator('#allStreams .findStream').first()).toHaveAttribute('data-stream-name', order[0])
		expect(await allNames(page, '#allStreams')).toEqual(order)
	}
})

test('shows a long list a page at a time', async ({ page }) => {
	// Two full pages and one more.
	const size = pageSizeFor(page.viewportSize()!.height)
	const total = size * 2 + 1
	const many = Array.from({ length: total }, (_, index) => live(`channel${String(index).padStart(2, '0')}`, index))
	await signIn(page, many)
	const fetched: string[] = []
	page.on('request', (request) => fetched.push(request.url()))
	await openFind(page)
	const followed = page.locator('#followedStreams')
	await expect(followed.locator('.findStream')).toHaveCount(size)
	await expect(followed).toContainText(`1-${size} of ${total}`)
	await expect(followed.getByRole('button', { name: 'Previous page' })).toBeDisabled()
	// The second page's pictures are asked for before it is turned to.
	await expect.poll(() => fetched).toContainEqual(expect.stringContaining(`https://static-cdn.jtvnw.net/${many[size].user_login}-160x90.jpg?t=`))

	await followed.getByRole('button', { name: 'Next page' }).click()
	await followed.getByRole('button', { name: 'Next page' }).click()
	await expect(followed).toContainText(`${total}-${total} of ${total}`)
	expect(await names(page, '#followedStreams')).toEqual([many[total - 1].user_login])
	await expect(followed.getByRole('button', { name: 'Next page' })).toBeDisabled()
})

test('leaves the scroll and the page buttons where they are from page to page', async ({ page }) => {
	// Short enough for the dialog to scroll.
	const viewport = page.viewportSize()!
	await page.setViewportSize({ width: viewport.width, height: 500 })
	// Enough for two full pages and one more, so the last page is short.
	const size = pageSizeFor(page.viewportSize()!.height)
	const total = size * 2 + 1
	const extra = Array.from({ length: total - streams.length }, (_, index) => live(`elsewhere${index}`, index))
	await signIn(page, extra)
	await openFind(page)
	const all = page.locator('#allStreams')
	const body = page.locator('#findBody')
	const next = all.getByRole('button', { name: 'Next page' })
	const previous = all.getByRole('button', { name: 'Previous page' })
	await expect(all.locator('.findStream')).toHaveCount(size)
	await expect(page.locator('#find [data-slot="scroll-area-scrollbar"]')).toBeVisible()
	expect(await body.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0)
	// All the way down, where a shorter page would pull the scroll back.
	await body.evaluate((element) => (element.scrollTop = element.scrollHeight))
	// Waits for the dialog to finish growing into place.
	await next.hover()
	const scrolled = () => body.evaluate((element) => element.scrollTop)
	const before = { scroll: await scrolled(), button: await next.boundingBox() }
	expect(before.scroll).toBeGreaterThan(0)

	for (const [button, shown] of [
		[next, `${size + 1}-${size * 2}`],
		[next, `${total}-${total}`],
		[previous, `${size + 1}-${size * 2}`],
		[previous, `1-${size}`],
	] as const) {
		await button.click()
		await expect(all).toContainText(`${shown} of ${total}`)
		expect(await scrolled()).toBe(before.scroll)
		expect(await next.boundingBox()).toEqual(before.button)
	}
})

test('finishes the turn of the Refresh icon after a quick answer', async ({ page }) => {
	await signIn(page)
	await openFind(page)
	await expect(page.locator('#allStreams .findStream').first()).toBeVisible()
	// A turn long enough to still be going once the answer has been seen.
	await page.addStyleTag({ content: '#refreshStreamsButton svg { animation-duration: 3s !important }' })
	await page.route('https://api.twitch.tv/helix/streams**', (route) => route.fulfill({ json: { data: [live('newcomer', 2)], pagination: {} } }))
	const icon = page.locator('#refreshStreamsButton svg')

	await page.getByRole('button', { name: 'Refresh streams' }).click()
	await expect.poll(() => names(page, '#allStreams')).toEqual(['newcomer'])
	await expect(icon).toHaveClass(/animate-spin/)
	// It stops by itself once it is round.
	await expect(icon).not.toHaveClass(/animate-spin/, { timeout: 10_000 })
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
	test(`holds Refresh for a cooldown, with motion set to ${reducedMotion}`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion })
		await page.clock.install()
		const asked = await signIn(page)
		await openFind(page)
		await expect(page.locator('#allStreams .findStream').first()).toBeVisible()
		const refresh = page.getByRole('button', { name: 'Refresh streams' })
		const requests = asked.length

		await refresh.click()
		await expect.poll(() => asked.length).toBe(requests + 1)
		await expect(refresh).toBeDisabled()
		// A press while it is held asks for nothing.
		await refresh.click({ force: true })
		expect(asked.length).toBe(requests + 1)

		await page.clock.fastForward(5000)
		await expect(refresh).toBeEnabled()
		await refresh.click()
		await expect.poll(() => asked.length).toBe(requests + 2)
	})
}

test('brings the lists up to date on Refresh', async ({ page }) => {
	await signIn(page)
	await openFind(page)
	await expect(page.locator('#followedStreams .findStream')).toHaveCount(1)

	// What is live has changed since the dialog opened. The answer is held back to see the wait.
	let answer = () => {}
	const held = new Promise<void>((resolve) => (answer = resolve))
	await page.route('https://api.twitch.tv/helix/streams**', async (route) => {
		await held
		await route.fulfill({ json: { data: [live('newcomer', 2)], pagination: {} } })
	})
	const refresh = page.getByRole('button', { name: 'Refresh streams' })
	await refresh.click()
	await expect(refresh).toBeDisabled()
	// The old list stays up while the new one is on its way.
	await expect(page.locator('#allStreams .findStream').first()).toBeVisible()

	answer()
	await expect.poll(() => names(page, '#allStreams')).toEqual(['newcomer'])
	expect(await names(page, '#followedStreams')).toEqual(['newcomer'])
	// Held a little longer by the cooldown.
	await expect(refresh).toBeEnabled({ timeout: 10_000 })

	// Pick one for me chooses from the new list too.
	await page.locator('#pickStreamButton').click()
	await expect(page).toHaveURL(/twitch\.tv%2Fnewcomer/)
})

test('keeps the list and the place in it when Find is opened again, and brings it up to date', async ({ page }) => {
	await signIn(page)
	const many = Array.from({ length: 30 }, (_, index) => live(`player${String(index).padStart(2, '0')}`, index + 1))
	await page.route('https://api.twitch.tv/helix/streams**', (route) => route.fulfill({ json: { data: many, pagination: {} } }))
	await openFind(page)
	const all = page.locator('#allStreams')
	await all.getByRole('button', { name: 'Next page' }).click()
	const secondPage = await names(page, '#allStreams')
	const body = page.locator('#findBody')
	await body.evaluate((element) => (element.scrollTop = 120))

	await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
	await expect(page.getByRole('dialog')).toHaveCount(0)

	// The next answer is held back, to see what is shown while it is on its way.
	let answer = () => {}
	const held = new Promise<void>((resolve) => (answer = resolve))
	await page.route('https://api.twitch.tv/helix/streams**', async (route) => {
		await held
		await route.fulfill({ json: { data: [live('newcomer', 2)], pagination: {} } })
	})
	// The menu can close itself between being checked and being used, so try both together.
	const menu = page.locator('#menuButton')
	await expect(async () => {
		if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click()
		await page.locator('#findStreamButton').click({ timeout: 2000 })
	}).toPass()
	await expect(page.getByRole('dialog', { name: 'Find a stream' })).toBeVisible()

	// The list is there at once, where it was left, and Refresh shows that it is being brought up to date.
	await expect(page.locator('#find [role="status"]')).toHaveCount(0)
	expect(await names(page, '#allStreams')).toEqual(secondPage)
	await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBe(120)
	await expect(page.locator('#refreshStreamsButton svg')).toHaveClass(/animate-spin/)
	await expect(page.locator('#refreshStreamsButton')).toBeDisabled()

	answer()
	await expect.poll(() => names(page, '#allStreams')).toEqual(['newcomer'])
})

test('asks for new pictures on Refresh', async ({ page }) => {
	await signIn(page)
	await openFind(page)
	const picture = page.locator('#allStreams [data-stream-name="quiet"] img')
	await expect(picture).toHaveAttribute('src', /quiet-160x90\.jpg\?t=\d+$/)
	const before = await picture.getAttribute('src')

	await page.getByRole('button', { name: 'Refresh streams' }).click()
	await expect(picture).not.toHaveAttribute('src', before!)
})

test('picks only from the streams listed', async ({ page }) => {
	const asked = await signIn(page)
	await openFind(page)
	await expect(page.locator('#allStreams .findStream').first()).toHaveAttribute('data-stream-name', 'quiet')
	const requests = asked.length

	await filterViewers(page, 'Under 4 viewers')
	// Someone new going live is not picked until the lists have been brought up to date.
	await page.route('https://api.twitch.tv/helix/streams**', (route) => route.fulfill({ json: { data: [live('newcomer', 2)], pagination: {} } }))
	await page.locator('#pickStreamButton').click()
	await expect(page).toHaveURL(/twitch\.tv%2Fquiet/)
	expect(asked.length).toBe(requests)
})

test('lists a followed channel the search missed with all the others', async ({ page }) => {
	await signIn(page, [live('elsewhere', 1)])
	await openFind(page)
	await expect.poll(() => names(page, '#followedStreams')).toEqual(['elsewhere'])
	expect(await allNames(page, '#allStreams')).toEqual(['elsewhere', 'quiet', 'quips', 'friend', 'crowded'])
})

test('has nothing to pick when nothing is live', async ({ page }) => {
	await signIn(page, [])
	await page.route('https://api.twitch.tv/helix/streams?**', (route) => route.fulfill({ json: { data: [], pagination: {} } }))
	await openFind(page)
	await expect(page.locator('#find')).toContainText('No Jackbox streams are live right now.')
	await expect(page.locator('#pickStreamButton')).toBeDisabled()
})

test('lists by game at first, and remembers the grouping and order', async ({ page }) => {
	await signIn(page, undefined, false)
	await openFind(page)
	const byGame = page.getByRole('button', { name: 'By game' })
	const all = page.getByRole('button', { name: 'All' })
	const sort = page.getByRole('combobox', { name: 'Sort streams' })
	await expect(byGame).toHaveAttribute('aria-pressed', 'true')
	await expect(page.locator('#game-493174')).toBeVisible()
	// By game comes first of the two.
	await expect(page.getByRole('group', { name: 'Group streams' }).getByRole('button')).toHaveText(['By game', 'All'])
	await all.click()
	await sort.click()
	await page.getByRole('option', { name: 'Name: Z to A' }).click()
	await expect(sort).toContainText('Name: Z to A')

	await openFind(page)
	await expect(all).toHaveAttribute('aria-pressed', 'true')
	await expect(sort).toContainText('Name: Z to A')

	// Reset settings puts both back, without a reload.
	await page.keyboard.press('Escape')
	await expect(page.getByRole('dialog')).toHaveCount(0)
	const menu = page.locator('#menuButton')
	/** The menu can close itself between being checked and being used, so try both together. */
	const fromMenu = (button: string) =>
		expect(async () => {
			if ((await menu.getAttribute('aria-expanded')) !== 'true') await menu.click()
			await page.locator(button).click({ timeout: 2000 })
		}).toPass()
	await fromMenu('#settingsButton')
	await page.getByRole('button', { name: 'Reset settings' }).click()
	const confirm = page.getByRole('alertdialog')
	await confirm.getByRole('button', { name: 'Reset', exact: true }).click()
	await expect(confirm).toHaveCount(0)
	await page.locator('#settings').getByRole('button', { name: 'Close' }).click()
	await expect(page.locator('#settings')).toHaveCount(0)
	await fromMenu('#findStreamButton')
	await expect(byGame).toHaveAttribute('aria-pressed', 'true')
	await expect(sort).toContainText('Viewers: low to high')
})
