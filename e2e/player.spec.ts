import { expect, test, type Page, type Route } from '@playwright/test'

async function openReadyPlayer(page: Page) {
	await page.goto('/')
	// The first load compiles on the dev server, which can take a while when tests run side by side.
	await expect(page.locator('#player')).toHaveAttribute('style', /height:\s*\d+px/, { timeout: 15_000 })
}

/** A phone closes the view menu shortly after load, so it has to be opened again. */
async function openMenuOnPhone(page: Page, isMobile: boolean) {
	if (!isMobile) return
	const menu = page.locator('#menuButton')
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	await menu.click()
}

test('loads, switches panes, and keeps the saved view', async ({ page, isMobile }) => {
	const pageErrors: string[] = []
	page.on('pageerror', (error) => pageErrors.push(error.message))

	await openReadyPlayer(page)
	await expect(page.getByRole('heading', { name: 'Remote Jackbox Player' })).toBeVisible()
	// Phones start in swap view, larger screens in split view.
	await expect(page.locator('#player')).toHaveAttribute('data-view', isMobile ? 'swap' : 'split')

	await openMenuOnPhone(page, isMobile)
	await page.locator('#setupSplitViewButton').click()
	await expect(page.locator('#player')).toHaveAttribute('data-view', 'split')
	await expect(page.locator('#startPane')).toBeVisible()
	await expect(page.locator('#gameFrame')).toBeVisible()

	await page.locator('#setupSwapViewButton').click()
	await expect(page.locator('#player')).toHaveAttribute('data-view', 'swap')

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
		{ x: box.x + box.width + 28, y: box.y + box.height / 2 },
	)
	expect(hit).toBe('outside')
	expect(pageErrors).toEqual([])
})

test('scroll view stacks both panes inside the player', async ({ page, isMobile }) => {
	await openReadyPlayer(page)
	await openMenuOnPhone(page, isMobile)
	await page.locator('#setupScrollViewButton').click()
	await expect(page.locator('#player')).toHaveAttribute('data-view', 'scroll')
	const scrollable = await page.locator('#viewPanes').evaluate((element) => element.scrollHeight > element.clientHeight + 40)
	expect(scrollable).toBe(true)
	await page.locator('#viewPanes').evaluate((element) => {
		element.scrollTop = element.scrollHeight
	})
	await expect(page.locator('#gameFrame')).toBeInViewport()
})

test('labels every control while the menu is open', async ({ page, isMobile }) => {
	await openReadyPlayer(page)
	await openViewMenu(page)
	const names = ['Settings', 'How-To', 'Swap View', 'Split View', 'Scroll View', 'Swipe View', 'Find', 'Share']
	const tooltip = (name: string) => page.getByRole('tooltip', { name, exact: true })
	for (const name of names) await expect(tooltip(name)).toBeVisible()

	// The two URL bar labels sit side by side.
	const label = (name: string) => page.locator('[data-slot="tooltip-content"]').filter({ hasText: name }).first()
	await expect.poll(async () => {
		const find = await label('Find').boundingBox()
		const share = await label('Share').boundingBox()
		return find && share ? find.x + find.width <= share.x : false
	}).toBe(true)

	await page.locator('#menuButton').click()
	for (const name of names) await expect(tooltip(name)).toBeHidden()

	if (isMobile) return
	await page.locator('#menuButton').click()
	await expect(tooltip('Find')).toBeVisible()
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
	await expect(page.locator('#setupSwapViewButton')).toBeVisible()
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
		await expect(page.locator('#setupSwipeViewButton')).toBeVisible()

		await page.locator('#setupSwipeViewButton').click()
		await expect(page.locator('#player')).toHaveAttribute('data-view', 'swipe')
		await page.locator('#viewPanes').evaluate((element) => {
			element.scrollLeft = element.scrollWidth
		})
		await expectControlOnTop(page, '#menuButton')
		await expect(page.locator('#streamURL')).toBeVisible()
		await expect(page.locator('#setupSwipeViewButton')).toBeVisible()
	})

	test('split view fits a phone and every view mode can be selected', async ({ page }) => {
		await openReadyPlayer(page)
		await openViewMenu(page)
		await page.locator('#setupSplitViewButton').click()
		await expect(page.locator('#player')).toHaveAttribute('data-view', 'split')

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

		const modes = [
			['setupSwapViewButton', 'swap'],
			['setupScrollViewButton', 'scroll'],
			['setupSwipeViewButton', 'swipe'],
			['setupSplitViewButton', 'split'],
		] as const
		for (const [id, view] of modes) {
			await openViewMenu(page)
			await page.locator(`#${id}`).click()
			await expect(page.locator('#player')).toHaveAttribute('data-view', view)
		}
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

	for (const [view, button] of [['scroll', '#setupScrollViewButton'], ['swipe', '#setupSwipeViewButton']] as const) {
		test(`${view} view jumps between whole panes and keeps them below the URL bar`, async ({ page }) => {
			await openReadyPlayer(page)
			await openViewMenu(page)
			await page.locator(button).click()
			await expect(page.locator('#player')).toHaveAttribute('data-view', view)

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

	for (const [view, button, side] of [['scroll', '#setupScrollViewButton', 'scrollTop'], ['swipe', '#setupSwipeViewButton', 'scrollLeft']] as const) {
		test(`${view} view does not rest between panes`, async ({ page }) => {
			await openReadyPlayer(page)
			await openViewMenu(page)
			await page.locator(button).click()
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

		test('saves swap view when it is picked, even though it is already showing', async ({ page }) => {
			await openReadyPlayer(page)
			await expect(page.locator('#player')).toHaveAttribute('data-view', 'swap')
			expect(await page.evaluate(() => localStorage.getItem('rjp-activeView'))).toBeNull()

			await openViewMenu(page)
			await page.locator('#setupSwapViewButton').click()
			await expect.poll(() => page.evaluate(() => localStorage.getItem('rjp-activeView'))).toBe('swap')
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
		const preferSmall = page.getByRole('switch', { name: 'Prefer streams with 8 or fewer viewers' })
		await expect(preferSmall).toBeChecked()
		await preferSmall.click()
		const naughty = page.getByRole('switch', { name: 'Include The Jackbox Naughty Pack' })
		await expect(naughty).not.toBeChecked()
		await naughty.click()
		await page.getByRole('switch', { name: 'Invert UI' }).click()

		await page.reload()
		await openReadyPlayer(page)
		await openSettings(page)
		await expect(preferSmall).not.toBeChecked()
		await expect(page.getByRole('switch', { name: 'Include The Jackbox Naughty Pack' })).toBeChecked()
		await expect(page.getByRole('switch', { name: 'Invert UI' })).toBeChecked()
	})

	test('Invert UI moves the menu right and the pane buttons left', async ({ page }) => {
		await openReadyPlayer(page)
		const left = async (selector: string) => Math.round((await page.locator(selector).boundingBox())?.x ?? -1)
		await expect.poll(() => left('#menuButton')).toBe(0)
		await expect.poll(() => left('#streamControls')).toBe(350)

		await openSettings(page)
		await page.getByRole('switch', { name: 'Invert UI' }).click()
		await page.keyboard.press('Escape')
		await expect.poll(() => left('#menuButton')).toBe(350)
		await expect.poll(() => left('#streamControls')).toBe(0)
	})

	test('puts reload, then settings, above the menu close button', async ({ page }) => {
		await openReadyPlayer(page)
		const close = await page.getByRole('button', { name: 'Close menu' }).boundingBox()
		const reload = await page.locator('#menuItems .menuItem:last-child button').boundingBox()
		const settings = await page.locator('#settingsButton').boundingBox()
		const bottom = (box: typeof close) => Math.round((box?.y ?? 0) + (box?.height ?? 0))
		expect(bottom(reload)).toBe(Math.round(close?.y ?? -1))
		expect(bottom(settings)).toBe(Math.round(reload?.y ?? -1))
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
	for (const screen of [
		{ name: 'stacked', viewport: { width: 390, height: 844 }, size: 'height' as const, axis: 'y' as const },
		{ name: 'side by side', viewport: { width: 1180, height: 820 }, size: 'width' as const, axis: 'x' as const },
	]) {
		test.describe(screen.name, () => {
			test.use({ viewport: screen.viewport })

			test('resizes the panes, stops at 200px, and is remembered', async ({ page }) => {
				await openReadyPlayer(page)
				await openViewMenu(page)
				await page.locator('#setupSplitViewButton').click()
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
	await openViewMenu(page)
	await page.locator('#setupSplitViewButton').click()
	const touched = page.locator('#gameFrame[data-touched]')
	await expect(touched).toHaveCount(0)

	await page.frameLocator('#gameFrame').getByLabel('Room code').click()
	await expect(touched).toHaveCount(1)

	await openViewMenu(page)
	await page.locator('#reloadGameButton').click()
	await page.getByRole('button', { name: 'Reload', exact: true }).click()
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

	await openViewMenu(page)
	// Picking swap view again brings the game to the front.
	await page.locator('#setupSwapViewButton').click()
	await expect(stream).toHaveCount(0)
	await game.click()
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	await page.getByRole('button', { name: 'Cancel' }).click()
	await expect(page.getByRole('tooltip')).toHaveCount(0)
})

test.describe('menu on a phone held sideways', () => {
	test.use({ viewport: { width: 740, height: 340 }, hasTouch: true, isMobile: true })

	test('stays below the URL bar in split view', async ({ page }) => {
		await page.addInitScript(() => localStorage.setItem('rjp-activeView', 'split'))
		await openReadyPlayer(page)
		await openViewMenu(page)
		const menu = await page.locator('#menuItems').boundingBox()
		expect(menu?.y).toBeGreaterThanOrEqual(40)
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
