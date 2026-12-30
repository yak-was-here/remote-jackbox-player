/* global process, document, console */
// The feature picture: Find, the stream with the menu open, and a game in session with the menu open.
import path from 'node:path'
import { OUT, TEAL, dataUrl, folder, launch, usage } from './lib.mjs'

const [game] = process.argv.slice(2)
if (!game) usage('feature.mjs <game-name>')
const files = ['phone-find', 'phone-stream-menu', `phone-controls-game-${game}`].map((name) => path.join(folder('shots'), `${name}.png`))
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 2680, height: 1800 }, deviceScaleFactor: 1 })
await page.setContent(
	`<!doctype html><style>html,body{margin:0;height:100%;background:${TEAL}}body{display:flex;gap:52px;align-items:center;justify-content:center}img{width:824px;height:1688px;object-fit:cover;object-position:top;border-radius:36px;box-shadow:0 0 0 8px #06302b,0 24px 60px rgba(0,0,0,.35)}</style>${files.map((file) => `<img src="${dataUrl(file)}">`).join('')}`,
)
await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
await page.screenshot({ path: path.join(OUT, 'remote-jackbox-player-feature.png') })
console.log('made remote-jackbox-player-feature.png')
await browser.close()
