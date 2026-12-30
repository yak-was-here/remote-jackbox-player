/* global process, Buffer, URL, document, localStorage, location, Image */
// Shared parts of the promotion scripts. The directions are in media/AGENTS.md.
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'

export const APP = 'https://remote-jackbox-player.yak-was-here.com'
/** Everything the scripts make goes here. Raw pictures show real names, so it is never committed. */
export const OUT = path.resolve('promo-out')
/** Open only while signin.mjs is running. */
export const SIGNIN_PORT = 9333
export const TEAL = '#0b5f56'
export const PHONE = { viewport: { width: 412, height: 844 }, scale: 2, phone: true }
export const DESKTOP = { viewport: { width: 961, height: 721 }, scale: 1.5, phone: false }

export const folder = (...parts) => {
	const made = path.join(OUT, ...parts)
	fs.mkdirSync(made, { recursive: true })
	return made
}
export const dataUrl = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`
export const savePng = (url, file) => fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
export const watchUrl = (channel) => `${APP}/?streamURL=${encodeURIComponent(`https://twitch.tv/${channel}`)}`

export const launch = (scale = 1) =>
	chromium.launch({ channel: 'chrome', args: [`--force-device-scale-factor=${scale}`, '--autoplay-policy=no-user-gesture-required', '--mute-audio'] })

/** The Twitch sign-in from the window signin.mjs opened. It stays in memory: never print or save it. */
export async function signedInSession() {
	const browser = await chromium.connectOverCDP(`http://127.0.0.1:${SIGNIN_PORT}`).catch(() => null)
	const page = browser?.contexts()[0]?.pages().find((open) => open.url().startsWith(APP))
	return page ? page.evaluate(() => Object.entries(localStorage).filter(([key]) => key.startsWith('rjp-twitch'))) : []
}

export async function openContext(browser, { viewport, scale, phone }, session = []) {
	const context = await browser.newContext({ locale: 'en-US', viewport, deviceScaleFactor: scale, isMobile: phone, hasTouch: phone })
	// jackbox.tv's cookie banner covers the game. Its script is not loaded, so nothing is accepted.
	await context.route(/cookieyes/, (route) => route.abort())
	// Streams marked 18+ are left out of promotion material.
	await context.route('https://api.twitch.tv/helix/streams**', async (route) => {
		const response = await route.fetch()
		const body = await response.json()
		body.data = (body.data ?? []).filter((stream) => !stream.is_mature && !/18\s*\+|\+\s*18/.test(stream.title))
		await route.fulfill({ response, json: body })
	})
	await context.addInitScript(
		({ host, entries }) => {
			if (location.hostname !== host) return
			for (const [key, value] of entries) localStorage.setItem(key, value)
			localStorage.setItem('rjp-askFullscreen', 'false')
		},
		{ host: new URL(APP).hostname, entries: session },
	)
	return context
}

const twitchFrames = (page) => page.frames().filter((frame) => /twitch\.tv/.test(frame.url()))

/** Hides Twitch's cookie banner and pop-ups (nothing is accepted) and blurs profile photos. */
export async function tidyTwitch(page) {
	for (const frame of twitchFrames(page)) {
		await frame
			.evaluate(() => {
				let banner = document.querySelector('[data-a-target^="consent-banner"]')
				const chat = '[data-a-target="chat-send-button"]'
				while (banner?.parentElement && banner.parentElement !== document.body && !banner.parentElement.querySelector(chat)) banner = banner.parentElement
				if (banner) banner.style.display = 'none'
				for (const button of document.querySelectorAll('button[aria-label="Close"]')) button.click()
			})
			.catch(() => {})
		await frame.addStyleTag({ content: 'img[src*="profile_image"], .tw-image-avatar, .tw-avatar img { filter: blur(6px) !important }' }).catch(() => {})
	}
}

/** Blurs [x, y, width, height, radius?] boxes of a finished picture. Blurring a live player would pause it. */
export async function blurPicture(browser, source, target, boxes) {
	const page = await browser.newPage()
	const url = await page.evaluate(
		async ({ data, boxes }) => {
			const image = new Image()
			image.src = data
			await image.decode()
			const canvas = document.createElement('canvas')
			canvas.width = image.width
			canvas.height = image.height
			const pen = canvas.getContext('2d')
			pen.drawImage(image, 0, 0)
			for (const [x, y, width, height, radius = 14] of boxes) {
				pen.save()
				pen.beginPath()
				pen.rect(x, y, width, height)
				pen.clip()
				pen.filter = `blur(${radius}px)`
				pen.drawImage(image, 0, 0)
				pen.restore()
			}
			return canvas.toDataURL('image/png')
		},
		{ data: dataUrl(source), boxes },
	)
	savePng(url, target)
	await page.close()
}

export const usage = (text) => {
	process.stderr.write(`Usage: node scripts/promo/${text}\n`)
	process.exit(1)
}
