/* global process, console, localStorage, setTimeout */
// Opens a window on the live app for a person to sign in to Twitch, and keeps it open for the other scripts.
import { chromium } from '@playwright/test'
import { APP, SIGNIN_PORT } from './lib.mjs'

const browser = await chromium.launch({ channel: 'chrome', headless: false, args: [`--remote-debugging-port=${SIGNIN_PORT}`] })
const context = await browser.newContext()
const page = await context.newPage()
await page.goto(APP)
await page.locator('#findConnectButton').click().catch(() => console.log('Press Find, then connect Twitch.'))
console.log('Sign in in the window. Leave it open, and press Ctrl+C here when the pictures are done.')
let told = false
for (;;) {
	const signedIn = page.url().startsWith(APP) && (await page.evaluate(() => !!localStorage.getItem('rjp-twitchAuthToken')).catch(() => false))
	if (signedIn && !told) console.log('Signed in.')
	told ||= signedIn
	if (page.isClosed()) process.exit(0)
	await new Promise((done) => setTimeout(done, 3000))
}
