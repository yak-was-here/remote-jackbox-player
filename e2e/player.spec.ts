import { expect, test, type Page, type Route } from '@playwright/test'

import packageJson from '../package.json' with { type: 'json' }
import { closeFind } from './close-find'
import { openAsInstalled } from './no-prompt'

// The full screen question has its own tests, and would cover every phone page here.
test.beforeEach(async ({ page }) => {
	await openAsInstalled(page)
})

async function openReadyPlayer(page: Page) {
	await page.goto('/')
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
	if (!new URL(page.url()).searchParams.has('streamURL')) await closeFind(page)
}

test('loads, switches panes, and keeps the saved layout', async ({ page, isMobile }) => {
	const pageErrors: string[] = []
	page.on('pageerror', (error) => pageErrors.push(error.message))

	await openReadyPlayer(page)
	await expect(page.getByRole('heading', { name: 'Remote Jackbox Player' })).toBeVisible()
	// Phones start in swap view, larger screens in split view.
	await expect(page.locator('#player')).toHaveAttribute('data-view', isMobile ? 'swap' : 'split')

	await pickLayout(page, 'Split')
	await expect(page.locator('#startPane')).toBeVisible()
	await expect(page.locator('#gameFrame')).toBeVisible()

	await pickLayout(page, 'Swap')

	await page.reload()
	await expect(page.locator('#player')).toHaveAttribute('data-view', 'swap')
	await expect.poll(() => page.evaluate(() => localStorage.getItem('rjp-activeView'))).toBe('swap')

	const box = await page.locator('#menuButton').boundingBox()
	expect(box).not.toBeNull()
	if (!box) return
	const hit = await page.evaluate(
		({ x, y }) => {
			const el = document.elementFromPoint(x, y)
			return el?.closest('#menu') ? 'menu' : 'outside'
		},
		{ x: box.x - 28, y: box.y + box.height / 2 },
	)
	expect(hit).toBe('outside')
	expect(pageErrors).toEqual([])
})

test('scroll layout stacks both panes inside the player', async ({ page }) => {
	await openReadyPlayer(page)
	await pickLayout(page, 'Scroll')
	const scrollable = await page.locator('#viewPanes').evaluate((element) => element.scrollHeight > element.clientHeight + 40)
	expect(scrollable).toBe(true)
	await page.locator('#viewPanes').evaluate((element) => {
		element.scrollTop = element.scrollHeight
	})
	await expect(page.locator('#gameFrame')).toBeInViewport()
})

test('shows the labels for 3 seconds when a stream is in the address', async ({ page }) => {
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.fulfill({ contentType: 'text/html', body: 'stub' }))
	// Stopped before the page loads, so a slow machine cannot use up the 3 seconds.
	await page.clock.install()
	await page.clock.pauseAt(Date.now() + 1000)
	await page.goto('/?streamURL=https%3A%2F%2Ftwitch.tv%2Fjackboxplay')
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
	const menu = page.locator('#menuButton')
	await expect(menu).toHaveAttribute('aria-expanded', 'true')
	await page.clock.runFor(2000)
	await expect(menu).toHaveAttribute('aria-expanded', 'true')
	await page.clock.runFor(1500)
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	await expect(page.getByRole('tooltip', { name: 'Find', exact: true })).toBeHidden()
})

test('labels every control while the menu is open', async ({ page, isMobile }) => {
	await openReadyPlayer(page)
	await openViewMenu(page)
	// A phone starts in swap layout, which reloads the pane on top. Split asks which.
	const names = ['How-to', ...(isMobile ? ['Full screen'] : []), 'Change layout', 'Settings', 'Find', isMobile ? 'Reload Stream' : 'Reload']
	const tooltip = (name: string) => page.getByRole('tooltip', { name, exact: true })
	for (const name of names) await expect(tooltip(name)).toBeVisible()

	await page.locator('#menuButton').click()
	for (const name of names) await expect(tooltip(name)).toBeHidden()

	if (isMobile) return
	await page.locator('#menuButton').click()
	await expect(tooltip('Find')).toBeVisible()
})

test('starts a visit with no stream in Find, with the menu closed', async ({ page }) => {
	// A small screen, where the control labels lie across the instructions.
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/')
	const find = page.getByRole('dialog', { name: 'Find a stream' })
	await expect(find).toBeVisible()
	await expect(find).toContainText('Remote Jackbox Player')
	await expect(page.locator('#menuButton')).toHaveAttribute('aria-expanded', 'false')

	// The How-to goes on top, and closing it comes back to Find.
	await find.getByRole('button', { name: 'How-to' }).click()
	await expect(page.locator('#howTo')).toBeVisible()
	// A dialog that is still opening does not have Escape to itself yet.
	await page.waitForTimeout(300)
	await page.keyboard.press('Escape')
	await expect(page.locator('#howTo')).toHaveCount(0)
	await expect(find).toBeVisible()

	// The blank URL bar stays, whether the menu is open or not.
	await closeFind(page)
	const bar = async () => Math.round((await page.locator('#streamURLBar').boundingBox())?.y ?? -1)
	const instructions = page.locator('#startPane > div')
	await expect(instructions).toHaveCSS('filter', 'none')
	await page.locator('#menuButton').click()
	await expect(instructions).toHaveCSS('filter', /blur/)
	await page.locator('#menuButton').click()
	await expect(instructions).toHaveCSS('filter', /none|blur\(0px\)/)
	await expect.poll(bar).toBe(0)
})

test('puts the name and a How-to button on Settings too', async ({ page }) => {
	await openReadyPlayer(page)
	await openViewMenu(page)
	await page.locator('#settingsButton').click()
	const settings = page.getByRole('dialog', { name: 'Settings' })
	await expect(settings).toContainText('Remote Jackbox Player')
	await settings.getByRole('button', { name: 'How-to' }).click()
	await expect(page.locator('#howTo')).toBeVisible()
	// Going on to Find leaves both behind.
	await page.locator('#howToFindButton').click()
	await expect(page.getByRole('dialog', { name: 'Find a stream' })).toBeVisible()
	await expect(page.locator('#settings')).toHaveCount(0)
})

test('closes the menu, and nothing else, when the blurred instructions are pressed', async ({ page }) => {
	// A small screen, where the control labels lie across the instructions.
	await page.setViewportSize({ width: 390, height: 844 })
	await openReadyPlayer(page)
	const menu = page.locator('#menuButton')
	const howTo = (await page.locator('#startPane button').last().boundingBox())!
	await menu.click()
	await expect(page.locator('#startPane > div')).toHaveCSS('filter', /blur/)
	// Right on the How to play link.
	await page.mouse.click(howTo.x + howTo.width / 2, howTo.y + howTo.height / 2)
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	await expect(page.locator('#howTo')).toHaveCount(0)
	await expect(page.locator('#startPane > div')).toHaveCSS('filter', /none|blur\(0px\)/)
	await page.getByRole('button', { name: 'How to play' }).click()
	await expect(page.locator('#howTo')).toBeVisible()
})

test('leaves the instructions alone on a larger screen, where no label covers them', async ({ page }) => {
	await page.setViewportSize({ width: 1180, height: 820 })
	await openReadyPlayer(page)
	await page.locator('#menuButton').click()
	await expect(page.getByRole('tooltip', { name: 'Find', exact: true })).toBeVisible()
	await expect(page.locator('#startPane > div')).toHaveCSS('filter', 'none')
	await page.getByRole('button', { name: 'How to play' }).click()
	await expect(page.locator('#howTo')).toBeVisible()
})

test('goes from the How-to to the URL field', async ({ page }) => {
	await openReadyPlayer(page)
	await page.getByRole('button', { name: 'How to play' }).click()
	await page.getByRole('link', { name: 'the bar' }).click()
	await expect(page.locator('#howTo')).toHaveCount(0)
	await expect(page.locator('#streamURL')).toBeFocused()

	// From a stream, where the bar is away.
	await page.locator('#streamURL').fill('https://example.com/live')
	await page.locator('#streamURL').press('Enter')
	await openViewMenu(page)
	await page.locator('#howToButton').click()
	await page.getByRole('link', { name: 'the bar' }).click()
	await expect(page.locator('#streamURL')).toBeFocused()
	await expect(page.locator('#streamURL')).toBeInViewport()
})

test('shows the version number on the How-to', async ({ page }) => {
	await openReadyPlayer(page)
	await page.getByRole('button', { name: 'How to play' }).click()
	await expect(page.locator('#appVersion')).toHaveText(`v${packageJson.version}`)
})

test('opens the How-to where it was left', async ({ page }) => {
	await openReadyPlayer(page)
	const open = page.getByRole('button', { name: 'How to play' })
	const body = page.locator('#howToBody')
	const scrolled = () => body.evaluate((element) => Math.round(element.scrollTop))
	await open.click()
	await expect(body).toBeVisible()
	await page.waitForTimeout(300)
	await body.evaluate((element) => (element.scrollTop = 250))
	await expect.poll(scrolled).toBe(250)
	await page.keyboard.press('Escape')
	await expect(page.locator('#howTo')).toHaveCount(0)
	await open.click()
	await expect.poll(scrolled).toBe(250)
})

test('keeps internal navigation on this host', async ({ page }) => {
	await openReadyPlayer(page)
	const host = new URL(page.url()).host
	await page.getByRole('button', { name: 'How to play' }).click()
	await page.getByRole('link', { name: 'game pane' }).click()
	await expect(page.locator('#howTo')).toHaveCount(0)
	expect(new URL(page.url()).host).toBe(host)
	expect(page.url()).not.toContain('yak-was-here.com')
	expect(page.url()).not.toContain('isaacyakl.com')
	expect(page.url()).not.toContain('remote-jackbox-player.vercel.app')

	const input = page.locator('#streamURL')
	await input.fill('https://example.com/live')
	await input.press('Enter')
	await expect(page).toHaveURL(/streamURL=https%3A%2F%2Fexample.com%2Flive/)
	expect(new URL(page.url()).host).toBe(host)

	// Submitting a stream closes the chrome and the stream iframe covers the bar.
	await page.locator('#menuButton').click()
	await expect(page.locator('#shareButton')).toBeVisible()
	await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
	await page.locator('#shareButton').click()
	await expect(page.getByRole('alert').filter({ hasText: 'URL Copied' })).toBeVisible()
	const copied = await page.evaluate(() => navigator.clipboard.readText())
	const shared = new URL(copied)
	expect(shared.host).toBe(host)
	expect(shared.searchParams.get('streamURL')).toBe('https://example.com/live')
	expect(shared.protocol + '//' + shared.host).not.toBe('https://remote-jackbox-player.yak-was-here.com')
	expect(shared.protocol + '//' + shared.host).not.toBe('https://remote-jackbox-player.isaacyakl.com')
})

test('loads an address as it is typed, once it looks whole', async ({ page }) => {
	await openReadyPlayer(page)
	const input = page.locator('#streamURL')
	await input.click()
	await input.pressSequentially('https://d')
	// Longer than the pause that loads an address.
	await page.waitForTimeout(1600)
	await expect(page).not.toHaveURL(/streamURL/)
	await input.fill('')
	await input.pressSequentially('https://example.com/live', { delay: 20 })
	await expect(page).not.toHaveURL(/streamURL/)
	await expect(page).toHaveURL(/streamURL=https%3A%2F%2Fexample.com%2Flive$/)
	await expect(input).toBeFocused()
})

test('hides the control labels while typing on a touch screen', async ({ page, isMobile }) => {
	await openReadyPlayer(page)
	await openViewMenu(page)
	const labels = page.getByRole('tooltip')
	await expect(labels.first()).toBeVisible()
	await page.locator('#streamURL').click()
	if (isMobile) await expect(labels).toHaveCount(0)
	else await expect(labels.first()).toBeVisible()
	await page.locator('#streamURL').blur()
	await expect(labels.first()).toBeVisible()
})

test('keeps a stream url in the address bar and the field', async ({ page }) => {
	await openReadyPlayer(page)
	const input = page.locator('#streamURL')
	await input.fill('https://example.com/live')
	await input.press('Enter')
	await expect(page).toHaveURL(/streamURL=https%3A%2F%2Fexample.com%2Flive/)
	await page.reload()
	await expect(page.locator('#streamURL')).toHaveValue('https://example.com/live')
	await expect(page.locator('#unknownStream')).toHaveAttribute('src', 'https://example.com/live')
})

// A shared link can name any site, so that site must not be able to replace the app.
test('keeps another stream site from taking over the tab', async ({ page }) => {
	const hijack = `<button onclick="this.textContent = 'Tried'; top.location.href = 'https://example.org/'">Watch</button>`
	await page.route('https://example.com/**', (route) => route.fulfill({ contentType: 'text/html', body: hijack }))
	await page.route('https://example.org/**', (route) => route.fulfill({ contentType: 'text/html', body: 'taken over' }))
	await page.goto('/?streamURL=https%3A%2F%2Fexample.com%2Flive')
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
	await page.frameLocator('#unknownStream').getByRole('button', { name: 'Watch' }).click()
	// Time for the navigation to happen, if the browser allowed it.
	await page.waitForTimeout(1500)
	expect(new URL(page.url()).hostname).toBe('127.0.0.1')
	await expect(page.locator('#unknownStream')).toHaveCount(1)
})

async function openViewMenu(page: Page) {
	const button = page.locator('#menuButton')
	await expect(button).toBeVisible()
	// Narrow layouts close the menu once after the opening peek. Wait that out so a later open stays open.
	if ((await button.getAttribute('aria-expanded')) === 'true') {
		await expect(button)
			.toHaveAttribute('aria-expanded', 'false', { timeout: 2000 })
			.catch(() => undefined)
	}
	if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click()
	await expect(page.locator('#changeLayoutButton')).toBeVisible()
}

async function pickLayout(page: Page, name: 'Swap' | 'Split' | 'Scroll' | 'Swipe') {
	await openViewMenu(page)
	await page.locator('#changeLayoutButton').click()
	await page.getByRole('combobox', { name: 'Layout' }).click()
	await page.getByRole('option', { name, exact: true }).click()
	await expect(page.getByRole('listbox')).toHaveCount(0)
	await page.keyboard.press('Escape')
	await expect(page.locator('#settings')).toHaveCount(0)
	await expect(page.locator('#player')).toHaveAttribute('data-view', name.toLowerCase())
}

async function expectControlOnTop(page: Page, selector: string) {
	const box = await page.locator(selector).boundingBox()
	expect(box).not.toBeNull()
	if (!box) return
	const hit = await page.evaluate(
		({ x, y }) => {
			const el = document.elementFromPoint(x, y)
			if (el?.closest('#gameFrame')) return 'gameFrame'
			if (el?.closest('#menuButton')) return 'menuButton'
			return el?.id || el?.tagName || 'none'
		},
		{ x: box.x + box.width / 2, y: box.y + box.height / 2 },
	)
	expect(hit).toBe('menuButton')
}

test.describe('phone width', () => {
	test.use({ viewport: { width: 390, height: 844 } })

	test('menu button stays clickable over the game pane and in swipe view', async ({ page }) => {
		await openReadyPlayer(page)
		await expect(page.locator('#menuButton')).toHaveAttribute('aria-expanded', 'false')
		await expect(page.locator('#menu')).toHaveJSProperty('parentElement.id', 'player')
		await expect(page.locator('#streamURLBar')).toHaveJSProperty('parentElement.id', 'player')
		await expect(page.locator('#streamControls')).toHaveJSProperty('parentElement.id', 'player')
		await expect(page.locator('#gameControls')).toHaveJSProperty('parentElement.id', 'player')

		await page.locator('#streamControls .swapViewButton').click()
		await expect(page.locator('#player')).toHaveAttribute('data-view', 'swap')
		await expectControlOnTop(page, '#menuButton')
		await page.locator('#menuButton').click()
		await expect(page.locator('#changeLayoutButton')).toBeVisible()

		await pickLayout(page, 'Swipe')
		await page.locator('#viewPanes').evaluate((element) => {
			element.scrollLeft = element.scrollWidth
		})
		await expectControlOnTop(page, '#menuButton')
		await expect(page.locator('#streamURL')).toBeVisible()
		await expect(page.locator('#changeLayoutButton')).toBeVisible()
	})

	test('split layout fits a phone and every layout can be picked', async ({ page }) => {
		await openReadyPlayer(page)
		await pickLayout(page, 'Split')

		const stream = await page.locator('#streamPane').boundingBox()
		const game = await page.locator('#gameFrame').boundingBox()
		expect(stream).not.toBeNull()
		expect(game).not.toBeNull()
		if (!stream || !game) return
		expect(stream.width).toBeGreaterThan(360)
		expect(game.width).toBeGreaterThan(360)
		expect(game.y).toBeGreaterThan(stream.y)

		const clipped = await page.locator('#startPane p').first().evaluate((element) => element.scrollWidth > element.clientWidth + 1)
		expect(clipped).toBe(false)

		for (const name of ['Swap', 'Scroll', 'Swipe', 'Split'] as const) await pickLayout(page, name)
	})
})

test('unknown routes return 404 and a relative home link', async ({ page }) => {
	const response = await page.goto('/does-not-exist')
	expect(response?.status()).toBe(404)
	const home = page.getByRole('link', { name: 'Back home' })
	await expect(home).toBeVisible()
	await expect(home).toHaveAttribute('href', '/')
	await home.click()
	await expect(page.locator('#player')).toBeVisible()
})

test.describe('phone paging', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

	for (const [view, button] of [['scroll', 'Scroll'], ['swipe', 'Swipe']] as const) {
		test(`${view} view jumps between whole panes and keeps them below the URL bar`, async ({ page }) => {
			await openReadyPlayer(page)
			await pickLayout(page, button)

			const bar = page.locator('#streamURLBarControls')
			const top = async (selector: string) => Math.round((await page.locator(selector).boundingBox())?.y ?? -1)
			const left = async (selector: string) => Math.round((await page.locator(selector).boundingBox())?.x ?? -1)
			const barHeight = Math.round((await bar.boundingBox())?.height ?? 0)
			await expect.poll(() => top('#streamPane')).toBe(barHeight)

			await expect(page.locator('#gameControls')).toBeHidden()
			await page.getByRole('button', { name: 'Show game' }).click()
			await expect.poll(() => top('#gamePane')).toBe(barHeight)
			await expect.poll(() => left('#gamePane')).toBe(0)
			await expect(page.locator('#streamControls')).toBeHidden()

			await page.getByRole('button', { name: 'Show stream' }).click()
			await expect.poll(() => top('#streamPane')).toBe(barHeight)
			await expect.poll(() => left('#streamPane')).toBe(0)
		})
	}
})

test.describe('phone paging settle', () => {
	test.use({ viewport: { width: 390, height: 844 } })

	for (const [view, button, side] of [['scroll', 'Scroll', 'scrollTop'], ['swipe', 'Swipe', 'scrollLeft']] as const) {
		test(`${view} view does not rest between panes`, async ({ page }) => {
			await openReadyPlayer(page)
			await pickLayout(page, button)
			const panes = page.locator('#viewPanes')
			const size = await panes.evaluate((element, side) => (side === 'scrollTop' ? element.clientHeight : element.clientWidth), side)

			// Stops a scroll part way with snapping off, as a swipe inside a cross-origin frame does.
			await panes.evaluate((element, side) => {
				element.style.scrollSnapType = 'none'
				element[side] = Math.round((side === 'scrollTop' ? element.clientHeight : element.clientWidth) * 0.7)
			}, side)
			await expect.poll(() => panes.evaluate((element, side) => Math.round(element[side]), side)).toBe(size)
		})
	}
})

test.describe('starting view', () => {
	const screens = [
		{ name: 'a phone held upright', viewport: { width: 390, height: 844 }, view: 'swap', sideBySide: false },
		{ name: 'a phone held sideways', viewport: { width: 844, height: 390 }, view: 'swap', sideBySide: false },
		{ name: 'a tablet held upright', viewport: { width: 820, height: 1180 }, view: 'split', sideBySide: false },
		{ name: 'a tablet held sideways', viewport: { width: 1180, height: 820 }, view: 'split', sideBySide: true },
	]

	for (const screen of screens) {
		test.describe(screen.name, () => {
			test.use({ viewport: screen.viewport, hasTouch: true, isMobile: true })

			test(`starts in ${screen.view} view without saving it`, async ({ page }) => {
				// A visit from before the default view was removed left this behind.
				await page.addInitScript(() => localStorage.setItem('rjp-activeView', 'default'))
				await openReadyPlayer(page)
				await expect(page.locator('#player')).toHaveAttribute('data-view', screen.view)
				expect(await page.evaluate(() => localStorage.getItem('rjp-activeView'))).toBe('default')

				if (screen.view !== 'split') return
				const stream = await page.locator('#streamPane').boundingBox()
				const game = await page.locator('#gamePane').boundingBox()
				expect(stream).not.toBeNull()
				expect(game).not.toBeNull()
				if (!stream || !game) return
				expect(game.x > stream.x).toBe(screen.sideBySide)
				expect(game.y > stream.y).toBe(!screen.sideBySide)
			})
		})
	}

	test.describe('on a phone', () => {
		test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

		test('names the swap button after the pane it shows', async ({ page }) => {
			await openReadyPlayer(page)
			await page.getByRole('button', { name: 'Show game' }).click()
			await expect(page.locator('#gameControls')).toBeVisible()
			await page.getByRole('button', { name: 'Show stream' }).click()
			await expect(page.locator('#streamControls')).toBeVisible()
		})
	})
})

test.describe('url bar', () => {
	test.use({ viewport: { width: 320, height: 568 } })

	test('keeps the share button on the screen', async ({ page }) => {
		await openReadyPlayer(page)
		await openViewMenu(page)

		await expect.poll(async () => {
			const box = await page.locator('#shareButton').boundingBox()
			return box ? Math.round(box.x + box.width) : null
		}).toBe(320)
	})
})

test.describe('settings', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

	async function openSettings(page: Page) {
		await openViewMenu(page)
		await page.locator('#settingsButton').click()
		await expect(page.locator('#settings')).toBeVisible()
	}

	test('are saved and survive a reload', async ({ page }) => {
		await openReadyPlayer(page)
		await openSettings(page)
		const naughty = page.getByRole('switch', { name: 'Include The Jackbox Naughty Pack' })
		await expect(naughty).not.toBeChecked()
		await naughty.click()
		await page.getByRole('switch', { name: 'Invert UI' }).click()

		await page.reload()
		await openReadyPlayer(page)
		await openSettings(page)
		await expect(page.getByRole('switch', { name: 'Include The Jackbox Naughty Pack' })).toBeChecked()
		await expect(page.getByRole('switch', { name: 'Invert UI' })).toBeChecked()
	})

	test('Invert UI moves the menu left and the pane buttons right', async ({ page }) => {
		await openReadyPlayer(page)
		const left = async (selector: string) => Math.round((await page.locator(selector).boundingBox())?.x ?? -1)
		await expect.poll(() => left('#menuButton')).toBe(350)
		await expect.poll(() => left('#streamControls')).toBe(0)

		await openSettings(page)
		await page.getByRole('switch', { name: 'Invert UI' }).click()
		await page.keyboard.press('Escape')
		await expect.poll(() => left('#menuButton')).toBe(0)
		await expect.poll(() => left('#streamControls')).toBe(350)
	})

	test('puts find, reload, then settings above the menu close button', async ({ page }) => {
		await openReadyPlayer(page)
			await openViewMenu(page)
		const box = async (selector: string) => (await page.locator(selector).boundingBox())!
		const stack = ['#settingsButton', '#reloadButton', '#findStreamButton', '#menuButton']
		for (let index = 1; index < stack.length; index += 1) {
			const above = await box(stack[index - 1])
			expect(Math.round(above.y + above.height)).toBe(Math.round((await box(stack[index])).y))
		}
	})

	test('highlights the layout when opened from Change layout', async ({ page }) => {
		await openReadyPlayer(page)
		await openViewMenu(page)
		await page.locator('#changeLayoutButton').click()
		await expect(page.locator('#layoutSetting')).toHaveAttribute('data-highlighted', 'true')
		await expect(page.getByRole('combobox', { name: 'Layout' })).toBeFocused()

		await page.keyboard.press('Escape')
		await openSettings(page)
		await expect(page.locator('#layoutSetting')).not.toHaveAttribute('data-highlighted')
	})

	test('can all be reset', async ({ page, isMobile }) => {
		await page.addInitScript(() => {
			if (sessionStorage.getItem('seeded')) return
			sessionStorage.setItem('seeded', 'true')
			localStorage.setItem('rjp-activeView', 'swipe')
			localStorage.setItem('rjp-splitRatio', '0.3')
			localStorage.setItem('rjp-chatWidth', '0.4')
			localStorage.setItem('rjp-chatHeight', '0.4')
			localStorage.setItem('rjp-includeNaughtyPack', 'true')
			localStorage.setItem('rjp-invertUI', 'true')
			localStorage.setItem('rjp-askFullscreen', 'false')
			localStorage.setItem('rjp-findGrouping', 'all')
			localStorage.setItem('rjp-findSort', 'name')
		})
		await openReadyPlayer(page)
		await openSettings(page)
		const reset = page.getByRole('button', { name: 'Reset settings' })
		const confirm = page.getByRole('alertdialog', { name: 'Reset settings?' })
		const invert = page.getByRole('switch', { name: 'Invert UI' })

		// Backing out changes nothing, and leaves Settings open.
		await reset.click()
		await confirm.getByRole('button', { name: 'Cancel' }).click()
		await expect(confirm).toHaveCount(0)
		await expect(invert).toBeChecked()
		await reset.click()
		// Until it has focus, Escape still belongs to Settings.
		await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
		// A dialog that is still opening does not have Escape to itself yet.
		await page.waitForTimeout(300)
		await page.keyboard.press('Escape')
		await expect(confirm).toHaveCount(0)
		await expect(page.locator('#settings')).toBeVisible()
		await expect(invert).toBeChecked()

		await reset.click()
		await confirm.getByRole('button', { name: 'Reset', exact: true }).click()
		await expect(confirm).toHaveCount(0)

		await expect(page.locator('#player')).toHaveAttribute('data-view', isMobile ? 'swap' : 'split')
		await expect(page.getByRole('switch', { name: 'Include The Jackbox Naughty Pack' })).not.toBeChecked()
		await expect(page.getByRole('switch', { name: 'Invert UI' })).not.toBeChecked()
		// Only phones and tablets have this one.
		if (isMobile) await expect(page.getByRole('switch', { name: 'Ask to play in full screen' })).toBeChecked()
		const saved = await page.evaluate(() => Object.keys(localStorage).filter((key) => /activeView|splitRatio|chatWidth|chatHeight|includeNaughty|invertUI|askFullscreen|findGrouping|findSort/.test(key)))
		expect(saved).toEqual([])
		if (!isMobile) await expect(page.locator('#splitDivider')).toHaveAttribute('aria-valuenow', '50')
	})

	test('offers to connect Twitch', async ({ page }) => {
		await openReadyPlayer(page)
		await openSettings(page)
		await expect(page.locator('#connectTwitchButton')).toBeVisible()
	})

	test('keeps each pane opaque in swap view', async ({ page }) => {
		await openReadyPlayer(page)
		for (const pane of ['#streamPane', '#gamePane']) {
			await expect(page.locator(pane)).toHaveCSS('background-image', /linear-gradient/)
		}
	})
})

test.describe('split divider', () => {
	for (const touch of [false, true]) {
		test.describe(touch ? 'on a touch screen' : 'with a mouse', () => {
			test.use({ viewport: { width: 820, height: 1180 }, hasTouch: touch })

			test('goes back to halves when tapped twice', async ({ page }) => {
				await page.addInitScript(() => {
					if (sessionStorage.getItem('seeded')) return
					sessionStorage.setItem('seeded', 'true')
					localStorage.setItem('rjp-activeView', 'split')
					localStorage.setItem('rjp-splitRatio', '0.3')
				})
				await openReadyPlayer(page)
				const divider = page.locator('#splitDivider')
				await expect(divider).toHaveAttribute('aria-valuenow', '30')
				const box = (await divider.boundingBox())!
				const x = box.x + box.width / 2
				const y = box.y + box.height / 2
				const press = () => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))

				await press()
				// Too long apart to count as a pair, and one tap alone moves nothing.
				await page.waitForTimeout(600)
				await press()
				await expect(divider).toHaveAttribute('aria-valuenow', '30')
				await press()
				await expect(divider).toHaveAttribute('aria-valuenow', '50')
				expect(await page.evaluate(() => localStorage.getItem('rjp-splitRatio'))).toBe('0.5000')
			})
		})
	}

	for (const screen of [
		{ name: 'stacked', viewport: { width: 390, height: 844 }, size: 'height' as const, axis: 'y' as const },
		{ name: 'side by side', viewport: { width: 1180, height: 820 }, size: 'width' as const, axis: 'x' as const },
	]) {
		test.describe(screen.name, () => {
			test.use({ viewport: screen.viewport })

			test('resizes the panes, stops at 200px, and is remembered', async ({ page }) => {
				await openReadyPlayer(page)
				await pickLayout(page, 'Split')
				const sizeOf = async (selector: string) => Math.round((await page.locator(selector).boundingBox())?.[screen.size] ?? -1)
				const drag = async (to: number) => {
					const box = (await page.locator('#splitDivider').boundingBox())!
					const x = box.x + box.width / 2
					const y = box.y + box.height / 2
					await page.mouse.move(x, y)
					await page.mouse.down()
					await page.mouse.move(screen.axis === 'x' ? to : x, screen.axis === 'y' ? to : y, { steps: 5 })
					await page.mouse.up()
				}

				await drag(0)
				await expect.poll(() => sizeOf('#streamPane')).toBe(200)
				await drag(2000)
				await expect.poll(() => sizeOf('#gamePane')).toBe(200)

				await drag(350)
				const chosen = await sizeOf('#streamPane')
				await page.reload()
				await openReadyPlayer(page)
				await expect(page.locator('#player')).toHaveAttribute('data-view', 'split')
				await expect.poll(async () => Math.abs((await sizeOf('#streamPane')) - chosen)).toBeLessThanOrEqual(2)
			})
		})
	}
})

test('marks the game once it is used, until it is reloaded', async ({ page }) => {
	await page.route('https://jackbox.tv/**', (route) => route.fulfill({ contentType: 'text/html', body: '<input aria-label="Room code">' }))
	await openReadyPlayer(page)
	await pickLayout(page, 'Split')
	const touched = page.locator('#gameFrame[data-touched]')
	await expect(touched).toHaveCount(0)

	await page.frameLocator('#gameFrame').getByLabel('Room code').click()
	await expect(touched).toHaveCount(1)

	await openViewMenu(page)
	await page.locator('#reloadButton').click()
	await page.getByRole('button', { name: 'Game', exact: true }).click()
	await expect(touched).toHaveCount(0)
})

test('slides the URL bar in from the top', async ({ page }) => {
	await openReadyPlayer(page)
	const width = page.viewportSize()!.width
	const bar = async () => {
		const box = await page.locator('#streamURLBar').boundingBox()
		return box ? [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)] : null
	}
	await expect.poll(bar).toEqual([0, 0, width, 40])

	// Submitting a stream closes the bar.
	await page.locator('#streamURL').fill('https://example.com/live')
	await page.locator('#streamURL').press('Enter')
	await expect.poll(bar).toEqual([0, -40, width, 40])

	await openViewMenu(page)
	await expect.poll(bar).toEqual([0, 0, width, 40])
})

test('reloads the pane that is showing, and closes the menu', async ({ page }) => {
	await page.route('https://jackbox.tv/**', (route) => route.fulfill({ contentType: 'text/html', body: 'game' }))
	await page.addInitScript(() => localStorage.setItem('rjp-activeView', 'swap'))
	await openReadyPlayer(page)
	await openViewMenu(page)
	const menu = page.locator('#menuButton')
	const stream = page.getByRole('button', { name: 'Reload Stream' })
	const game = page.getByRole('button', { name: 'Reload Game' })
	await expect(game).toHaveCount(0)

	await stream.click()
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	await expect(page.locator('#reload')).toHaveCount(0)

	await page.getByRole('button', { name: 'Show game' }).click()
	await openViewMenu(page)
	await expect(stream).toHaveCount(0)
	await game.click()
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	await page.getByRole('button', { name: 'Cancel' }).click()
	await expect(page.getByRole('tooltip')).toHaveCount(0)
})

test('asks which pane to reload in split layout', async ({ page }) => {
	let loads = 0
	await page.route('https://jackbox.tv/**', (route) => {
		loads += 1
		return route.fulfill({ contentType: 'text/html', body: 'game' })
	})
	await page.addInitScript(() => localStorage.setItem('rjp-activeView', 'split'))
	await openReadyPlayer(page)
	await expect.poll(() => loads).toBe(1)
	const reload = async (choice: string) => {
		await openViewMenu(page)
		await page.getByRole('button', { name: 'Reload', exact: true }).click()
		await expect(page.getByRole('alertdialog', { name: 'Reload which pane?' })).toBeVisible()
		await page.getByRole('button', { name: choice, exact: true }).click()
		await expect(page.locator('#reload')).toHaveCount(0)
	}

	await reload('Cancel')
	await reload('Stream')
	expect(loads).toBe(1)
	await reload('Game')
	await expect.poll(() => loads).toBe(2)
})

test.describe('menu on a phone held sideways', () => {
	test.use({ viewport: { width: 740, height: 290 }, hasTouch: true, isMobile: true })

	test('stays below the URL bar', async ({ page }) => {
		await openReadyPlayer(page)
		await openViewMenu(page)
		await expect.poll(async () => (await page.locator('#menuItems').boundingBox())?.y).toBeGreaterThanOrEqual(40)
	})
})

test('closes the menu and URL bar when the stream or game is clicked into', async ({ page }) => {
	const frame = (route: Route) => route.fulfill({ contentType: 'text/html', body: '<input aria-label="Field" style="margin-top:200px">' })
	await page.route('https://jackbox.tv/**', frame)
	await page.route('https://example.com/**', frame)
	await page.addInitScript(() => localStorage.setItem('rjp-activeView', 'split'))
	await openReadyPlayer(page)
	await page.locator('#streamURL').fill('https://example.com/live')
	const menu = page.locator('#menuButton')
	const bar = async () => Math.round((await page.locator('#streamURLBar').boundingBox())?.y ?? -1)

	for (const id of ['#gameFrame', '#unknownStream', '#gameFrame', '#gameFrame']) {
		await openViewMenu(page)
		await page.frameLocator(id).getByLabel('Field').click()
		await expect(menu).toHaveAttribute('aria-expanded', 'false')
		await expect.poll(bar).toBe(-40)
	}

	// From one frame straight into the other, which tells the page nothing.
	await openViewMenu(page)
	await page.frameLocator('#unknownStream').getByLabel('Field').click()
	await menu.click()
	await page.frameLocator('#gameFrame').getByLabel('Field').click()
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	// The URL field must not take focus back.
	await page.waitForTimeout(1200)
	await expect(page.locator('#streamURL')).not.toBeFocused()
})

test('goes full screen and back on a phone', async ({ page, isMobile }) => {
	await openReadyPlayer(page)
	await openViewMenu(page)
	const enter = page.getByRole('button', { name: 'Full screen', exact: true })
	// A computer has its own full screen key.
	if (!isMobile) {
		await expect(enter).toHaveCount(0)
		return
	}
	const full = () => page.evaluate(() => document.fullscreenElement !== null)
	await enter.click()
	await expect.poll(full).toBe(true)
	await expect(page.locator('#menuButton')).toHaveAttribute('aria-expanded', 'false')

	await openViewMenu(page)
	await page.getByRole('button', { name: 'Exit full screen' }).click()
	await expect.poll(full).toBe(false)
})

test('has its own icons and a full set of sharing tags', async ({ page, request }) => {
	await openReadyPlayer(page)
	for (const icon of await page.locator('link[rel="icon"]').all()) {
		const response = await request.get((await icon.getAttribute('href'))!)
		expect(response.headers()['content-type']).toBe(await icon.getAttribute('type'))
	}
	const content = (selector: string) => page.locator(selector).getAttribute('content')
	const image = await content('meta[property="og:image"]')
	expect(image).toBe('https://remote-jackbox-player.yak-was-here.com/share.png')
	expect(await content('meta[name="twitter:image"]')).toBe(image)
	const shared = await request.get(new URL(image!).pathname)
	expect(shared.headers()['content-type']).toBe('image/png')
})

test('opens and closes the menu with one button that stays put', async ({ page }) => {
	await openReadyPlayer(page)
	const button = page.locator('#menuButton')
	const look = async () => ({ box: await button.boundingBox(), menu: (await page.locator('#menu').boundingBox())!.y + (await page.locator('#menu').boundingBox())!.height })
	const closed = await look()
	expect(closed.box!.y + closed.box!.height).toBe(closed.menu)
	await button.click()
	await expect(page.locator('#findStreamButton')).toBeVisible()
	expect((await look()).box).toEqual(closed.box)
})

test('can be added to a home screen without the browser bar', async ({ page, request }) => {
	await openReadyPlayer(page)
	const href = await page.locator('link[rel="manifest"]').getAttribute('href')
	const manifest = await (await request.get(href!)).json()
	expect(manifest.display).toBe('fullscreen')
	await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', manifest.theme_color)
	const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
	for (const src of [touchIcon!, ...manifest.icons.map((icon: { src: string }) => icon.src)]) {
		const icon = await request.get(src)
		expect(icon.headers()['content-type']).toBe('image/png')
	}
})

test('shows a scrollbar, and keeps the close button in place, while a dialog scrolls', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 360 })
	await openReadyPlayer(page)
	for (const [button, dialog, body] of [
		['#settingsButton', '#settings', '#settingsBody'],
		['#howToButton', '#howTo', '#howToBody'],
	]) {
		await openViewMenu(page)
		await page.locator(button).click()
		const close = page.locator(dialog).getByRole('button', { name: 'Close' })
		await expect(close).toBeInViewport()
		// Drawn by the page, so it is there on phones too, and only ever up and down.
		await expect(page.locator(`${dialog} [data-slot="scroll-area-scrollbar"][data-orientation="vertical"]`)).toBeVisible()
		expect(await page.locator(body).evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0)
		// Let the dialog finish opening.
		await page.waitForTimeout(300)
		const before = await close.boundingBox()
		const scrolled = await page.locator(body).evaluate((element) => {
			element.scrollTop = element.scrollHeight
			return element.scrollTop
		})
		expect(scrolled).toBeGreaterThan(0)
		expect(await close.boundingBox()).toEqual(before)
		await close.click()
		await expect(page.locator(dialog)).toHaveCount(0)
	}
})

test('opens the find feature from the How-to', async ({ page }) => {
	await openReadyPlayer(page)
	await openViewMenu(page)
	await page.locator('#howToButton').click()
	await page.locator('#howToFindButton').click()
	await expect(page.getByRole('dialog', { name: 'Find a stream' })).toBeVisible()
	await expect(page.locator('#howTo')).toHaveCount(0)
})

test('flashes the layout setting, without a sideways scroll', async ({ page }) => {
	await openReadyPlayer(page)
	await openViewMenu(page)
	await page.locator('#changeLayoutButton').click()
	await expect(page.locator('#layoutSetting')).toHaveAttribute('data-highlighted', 'true')
	// Let the dialog finish opening.
	await page.waitForTimeout(300)
	await expect(page.locator('#layoutSetting')).toHaveCSS('animation-name', 'highlight-flash')
	await expect(page.locator('#layoutSetting')).toHaveCSS('box-shadow', 'none')
	// A switch's tap area reaches past it, which must not make the settings scroll sideways.
	expect(await page.locator('#settingsBody').evaluate((body) => body.scrollWidth - body.clientWidth)).toBe(0)
})

test('shows Loading behind a pane until its frame has something to show', async ({ page }) => {
	// The game page never answers, so its frame stays empty.
	await page.route('https://jackbox.tv/**', () => new Promise(() => undefined))
	// The page's load event waits for the frame, so do not wait for it.
	await page.goto('/', { waitUntil: 'domcontentloaded' })
	await expect(page.locator('#gamePane .pane-loading')).toHaveText('Loading')
	// Nothing to wait for while there is no stream.
	await expect(page.locator('#streamPane .pane-loading')).toHaveCount(0)
	// The frame is painted over the notice.
	const onTop = await page.locator('#gamePane').evaluate((pane) => {
		const frame = pane.querySelector('iframe')!
		return getComputedStyle(frame).position === 'relative' && Boolean(pane.querySelector('.pane-loading')!.compareDocumentPosition(frame) & Node.DOCUMENT_POSITION_FOLLOWING)
	})
	expect(onTop).toBe(true)
})
