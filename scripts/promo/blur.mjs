/* global console, URL */
// Copies every picture in promo-out/raw to promo-out/shots, blurring the boxes listed for it in boxes.json.
import fs from 'node:fs'
import path from 'node:path'
import { blurPicture, folder, launch } from './lib.mjs'

const { pictures } = JSON.parse(fs.readFileSync(new URL('./boxes.json', import.meta.url), 'utf8'))
const raw = folder('raw')
const browser = await launch()
for (const file of fs.readdirSync(raw).filter((name) => name.endsWith('.png'))) {
	const boxes = pictures[file.replace('.png', '')] ?? []
	await blurPicture(browser, path.join(raw, file), path.join(folder('shots'), file), boxes)
	console.log(file, boxes.length ? `${boxes.length} blurred` : 'no boxes: look at it before using it')
}
await browser.close()
