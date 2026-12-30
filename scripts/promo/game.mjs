/* global process, console, fetch, setTimeout */
// Joins a running game as audience, never as a player, and takes a phone picture with the menu closed and open
// each time the game shows the audience something new.
import path from 'node:path'
import { PHONE, folder, launch, openContext, tidyTwitch, usage, watchUrl } from './lib.mjs'

const [channel, code, game] = process.argv.slice(2)
if (!game) usage('game.mjs <channel> <ROOM CODE> <game-name>')

// Before the game starts, joining could take a player seat.
let started = false
for (let i = 0; i < 6 && !started; i++) {
	const room = await (await fetch(`https://ecast.jackboxgames.com/api/v2/rooms/${code}`)).json()
	const info = room.body ?? {}
	if (!room.ok || !info.audienceEnabled || info.passwordRequired) usage('game.mjs: that room has no open audience')
	started = info.locked || info.full
	if (!started) await new Promise((done) => setTimeout(done, 20000))
}
if (!started) usage('game.mjs: the game has not started, so nothing was joined')

const browser = await launch(PHONE.scale)
const page = await (await openContext(browser, PHONE)).newPage()
const shot = (name) => page.screenshot({ path: path.join(folder('raw'), `${name}.png`) })
await page.goto(watchUrl(channel))
await page.waitForTimeout(36000)
await tidyTwitch(page)
await page.locator('#streamControls .swapViewButton').click()
const frame = page.frameLocator('#gameFrame')
await frame.locator('#roomcode').fill(code.toUpperCase(), { timeout: 20000 })
await frame.locator('#username').fill('Guest')
await page.waitForTimeout(3000)
const join = frame.locator('#button-join')
const label = (await join.innerText()).trim()
console.log('button says:', label)
if (!/audience/i.test(label)) {
	await browser.close()
	usage('game.mjs: not joining, it would take a player seat')
}
await join.click()
const seen = new Set()
const until = Date.now() + 260000
while (Date.now() < until && seen.size < 6) {
	await page.waitForTimeout(3000)
	const text = (await frame.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').trim()
	if (!text || /^waiting$/i.test(text) || seen.has(text)) continue
	seen.add(text)
	await page.waitForTimeout(700)
	await shot(`phone-game-${game}-${seen.size}`)
	await page.locator('#menuButton').click()
	await page.waitForTimeout(800)
	await shot(`phone-controls-game-${game}-${seen.size}`)
	await page.locator('#menuButton').click()
	console.log('taken', seen.size, JSON.stringify(text.slice(0, 120)))
}
await browser.close()
