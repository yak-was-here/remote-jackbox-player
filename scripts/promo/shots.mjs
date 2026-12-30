/* global process, console */
// Phone and desktop pictures of a live stream, into promo-out/raw. The Find pictures need signin.mjs running.
import path from 'node:path'
import { APP, DESKTOP, PHONE, folder, launch, openContext, signedInSession, tidyTwitch, usage, watchUrl } from './lib.mjs'

const [channel] = process.argv.slice(2)
if (!channel) usage('shots.mjs <channel>')
const session = await signedInSession()
if (!session.length) console.log('Not signed in: the Find pictures are skipped.')

async function take(shape, work) {
	const browser = await launch(shape.scale)
	const page = await (await openContext(browser, shape, session)).newPage()
	const shot = async (name) => {
		await page.screenshot({ path: path.join(folder('raw'), `${name}.png`) })
		console.log('taken', name)
	}
	await work(page, shot)
	await browser.close()
}
const find = async (page, shot, name) => {
	if (!session.length) return
	await page.goto(APP)
	await page.locator('#find .findStream').first().waitFor({ timeout: 40000 })
	await page.waitForTimeout(4000)
	await shot(name)
}
const watch = async (page) => {
	await page.goto(watchUrl(channel))
	await page.waitForTimeout(18000)
	await tidyTwitch(page)
	await page.waitForTimeout(3000)
}
const menu = async (page) => {
	await page.locator('#menuButton').click()
	await page.waitForTimeout(700)
}

await take(DESKTOP, async (page, shot) => {
	await find(page, shot, 'desktop-find')
	await watch(page)
	await shot('desktop-split')
	await menu(page)
	await shot('desktop-controls')
})
await take(PHONE, async (page, shot) => {
	await find(page, shot, 'phone-find')
	await watch(page)
	await shot('phone-stream')
	await menu(page)
	await shot('phone-stream-menu')
	await menu(page)
	await page.locator('#streamControls .swapViewButton').click()
	await page.waitForTimeout(3000)
	await shot('phone-game')
	await menu(page)
	await shot('phone-controls')
	await page.locator('#settingsButton').click()
	await page.locator('#settings').waitFor()
	await page.waitForTimeout(800)
	await shot('phone-settings')
})
process.exit(0)
