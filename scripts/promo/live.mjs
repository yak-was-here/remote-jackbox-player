/* global process, console */
// With no names: who is live in Twitch's Jackbox category. With names: a picture of each, to read room codes.
import path from 'node:path'
import { folder, launch, openContext, watchUrl } from './lib.mjs'

const channels = process.argv.slice(2)
const browser = await launch()
if (!channels.length) {
	const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 1800 } })
	await page.goto('https://www.twitch.tv/directory/category/jackbox-party-packs')
	await page.waitForTimeout(12000)
	const links = await page.locator('article a[href^="/"]').evaluateAll((all) => all.map((a) => a.getAttribute('href')))
	console.log([...new Set(links.map((link) => link.split('/')[1]))].join(' '))
	await page.screenshot({ path: path.join(folder('live'), 'directory.png') })
}
for (const channel of channels) {
	const context = await openContext(browser, { viewport: { width: 1600, height: 1000 }, scale: 1, phone: false })
	const page = await context.newPage()
	await page.goto(watchUrl(channel))
	// Long enough for an ad to finish.
	await page.waitForTimeout(34000)
	await page
		.locator('#twitchStream iframe')
		.first()
		.screenshot({ path: path.join(folder('live'), `${channel}.png`) })
		.then(() => console.log('captured', channel))
		.catch((error) => console.log('failed', channel, error.message.split('\n')[0]))
	await context.close()
}
await browser.close()
