/* global process, console, Buffer, document, Image, URL */
// The two clips: find a stream, switch between stream and game, six languages, end card.
//   video.mjs record <channel>   films the Find and language parts (signin.mjs must be running)
//   video.mjs build <game-name>  blurs them, draws the switching part and joins everything
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { APP, OUT, TEAL, dataUrl, folder, launch, openContext, signedInSession, tidyTwitch, usage, watchUrl } from './lib.mjs'

const FORMATS = {
	instagram: { width: 1080, height: 1920, band: 170, font: 54, shape: { viewport: { width: 432, height: 700 }, scale: 2.5, phone: true }, end: [74, 40], switchFont: 46, sheet: '216:-1,tile=8x4' },
	x: { width: 1920, height: 1080, band: 90, font: 42, shape: { viewport: { width: 1280, height: 660 }, scale: 1.5, phone: false }, end: [80, 46], switchFont: 42, sheet: '384:-1,tile=5x7' },
}
const CAPTIONS = { find: 'Find a live Jackbox stream', switch: 'Switch between stream and game in one tap', languages: 'Now in six languages' }

const [command, name] = process.argv.slice(2)
if (!['record', 'build'].includes(command) || !name) usage('video.mjs record <channel> | build <game-name>')

const ffmpeg = (args) =>
	execFileSync(process.env.FFMPEG ?? 'ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args.map((a) => a.replace(/\\/g, '/'))], { stdio: ['ignore', 'inherit', 'inherit'] })
const encode = ['-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-pix_fmt', 'yuv420p']

async function card(browser, width, height, body, file) {
	const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
	await page.setContent(
		`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:${TEAL};color:#fff;font-family:'Segoe UI',Arial,sans-serif}body{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}</style>${body}`,
	)
	await page.screenshot({ path: file })
	await page.close()
}

/** Films the page for `ms` while `act` runs, then puts the caption band above it. */
async function record(context, page, format, part, dir, ms, act) {
	const cdp = await context.newCDPSession(page)
	const frames = []
	const start = Date.now()
	cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
		frames.push({ at: (Date.now() - start) / 1000, data })
		cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
	})
	await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1920, everyNthFrame: 1 })
	if (act) await act()
	await page.waitForTimeout(Math.max(0, ms - (Date.now() - start)))
	await cdp.send('Page.stopScreencast')
	await cdp.detach()

	const shots = folder('video', path.basename(dir), part)
	const list = ['ffconcat version 1.0']
	frames.forEach((frame, i) => {
		const file = `f${String(i).padStart(5, '0')}.jpg`
		fs.writeFileSync(path.join(shots, file), Buffer.from(frame.data, 'base64'))
		const to = frames[i + 1]?.at ?? ms / 1000
		list.push(`file '${file}'`, `duration ${Math.max(0.001, to - (i === 0 ? 0 : frame.at)).toFixed(3)}`)
	})
	list.push(`file 'f${String(frames.length - 1).padStart(5, '0')}.jpg'`)
	fs.writeFileSync(path.join(shots, 'list.txt'), list.join('\n'))

	const caption = path.join(dir, `${part}-caption.png`)
	await card(context.browser(), format.width, format.band, `<div style="font-size:${format.font}px;font-weight:700">${CAPTIONS[part]}</div>`, caption)
	const chain = `[0:v]fps=30,scale=${format.width}:${format.height - format.band},setsar=1,pad=${format.width}:${format.height}:0:${format.band}[p];[p][1:v]overlay=0:0[out]`
	ffmpeg(['-f', 'concat', '-safe', '0', '-i', path.join(shots, 'list.txt'), '-i', caption, '-filter_complex', chain, '-map', '[out]', '-t', String(ms / 1000), ...encode, '-crf', '12', path.join(dir, `${part}.mp4`)])
}

async function recordAll(channel) {
	const session = await signedInSession()
	if (!session.length) console.log('Not signed in: the Find part is skipped.')
	for (const [kind, format] of Object.entries(FORMATS)) {
		const dir = folder('video', kind)
		const browser = await launch(format.shape.scale)
		const context = await openContext(browser, format.shape, session)
		if (session.length) {
			const find = await context.newPage()
			await find.goto(APP)
			await find.locator('#find .findStream').first().waitFor({ timeout: 40000 })
			await find.waitForTimeout(4000)
			await record(context, find, format, 'find', dir, 3000)
			await find.close()
		}
		const page = await context.newPage()
		await page.goto(watchUrl(channel))
		await page.waitForTimeout(18000)
		await tidyTwitch(page)
		if (format.shape.phone) await page.locator('#streamControls .swapViewButton').click()
		await page.locator('#menuButton').click()
		await page.waitForTimeout(600)
		await page.locator('#settingsButton').click()
		await page.locator('#settings').waitFor()
		await page.waitForTimeout(800)
		await record(context, page, format, 'languages', dir, 3500, async () => {
			await page.waitForTimeout(900)
			await page.locator('#languageSelect').click()
		})

		const end = path.join(dir, 'end.png')
		const icon = `<img src="${dataUrl(path.resolve('public/icons/icon-512.png'))}" style="width:260px;height:260px;border-radius:40px;margin-bottom:50px">`
		const [title, address] = format.end
		await card(browser, format.width, format.height, `${icon}<div style="font-size:${title}px;font-weight:800">Remote Jackbox Player</div><div style="font-size:${address}px;margin-top:30px;opacity:.92">${new URL(APP).hostname}</div>`, end)
		ffmpeg(['-loop', '1', '-i', end, '-t', '3', ...encode, '-crf', '12', path.join(dir, 'end.mp4')])
		console.log(kind, 'recorded')
		await browser.close()
	}
}

/** The stream and game pictures in turn, with the switch button lit and tapped: 180 frames. */
async function switchFrames(browser, format, views, target) {
	const { width, height, band, switchFont } = format
	const tall = height - band - 50
	const scale = tall / 1688
	const left = (width - 824 * scale) / 2
	const top = band + 25
	// The switch button sits in the middle of the left edge of a phone picture.
	const button = { x: left + 40 * scale, y: top + 800 * scale }
	const size = Math.max(62 * scale, 44)
	const page = await browser.newPage({ viewport: { width, height } })
	await page.setContent(`<!doctype html><meta charset="utf-8"><style>
		html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:${TEAL};font-family:'Segoe UI',Arial,sans-serif}
		canvas{position:absolute;left:${left}px;top:${top}px;width:${824 * scale}px;height:${tall}px;border-radius:${36 * scale}px;box-shadow:0 0 0 ${9 * scale}px #06302b,0 20px 60px rgba(0,0,0,.4)}
		svg{position:absolute;left:0;top:0}
		h1{position:absolute;left:0;top:0;width:100%;height:${band}px;margin:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:${switchFont}px;font-weight:700}
	</style><canvas id="stream" width="824" height="1688"></canvas><canvas id="game" width="824" height="1688"></canvas><h1>${CAPTIONS.switch}</h1><svg width="${width}" height="${height}"></svg>`)
	// The menu button in the game picture may be half faded, so it is copied from the stream picture.
	await page.evaluate(async (sources) => {
		const load = async (source) => {
			const image = new Image()
			image.src = source
			await image.decode()
			return image
		}
		const stream = await load(sources.stream)
		document.getElementById('stream').getContext('2d').drawImage(stream, 0, 0)
		const pen = document.getElementById('game').getContext('2d')
		pen.drawImage(await load(sources.game), 0, 0)
		pen.drawImage(stream, 746, 1322, 78, 76, 746, 1322, 78, 76)
	}, views)
	for (let i = 0; i < 180; i++) {
		const t = i / 30
		const part = Math.min(2, Math.floor(t / 2))
		const within = t - part * 2
		const tap = part < 2 ? Math.max(0, (within - 1.6) / 0.4) : 0
		const pulse = 1 + 0.12 * Math.sin(within * Math.PI * 2)
		await page.evaluate(
			({ part, tap, pulse, button, size, box }) => {
				document.getElementById('stream').style.visibility = part === 1 ? 'hidden' : 'visible'
				document.getElementById('game').style.visibility = part === 1 ? 'visible' : 'hidden'
				document.querySelector('svg').innerHTML = `
					<defs><mask id="m"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${box.r}" fill="#fff"/><circle cx="${button.x}" cy="${button.y}" r="${size * 1.3}" fill="#000"/></mask></defs>
					<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="${box.r}" fill="rgba(0,0,0,.4)" mask="url(#m)"/>
					<circle cx="${button.x}" cy="${button.y}" r="${size * pulse}" fill="none" stroke="#ffb020" stroke-width="${size * 0.17}"/>
					${tap > 0 ? `<circle cx="${button.x}" cy="${button.y}" r="${size * (0.35 + tap * 0.9)}" fill="rgba(255,176,32,${0.75 * (1 - tap * 0.5)})"/>` : ''}`
			},
			{ part, tap, pulse, button, size, box: { x: left, y: top, w: 824 * scale, h: tall, r: 36 * scale } },
		)
		await page.screenshot({ path: path.join(target, `${String(i).padStart(4, '0')}.png`) })
	}
	await page.close()
}

async function buildAll(game) {
	const { clips } = JSON.parse(fs.readFileSync(new URL('./boxes.json', import.meta.url), 'utf8'))
	const views = { stream: dataUrl(path.join(folder('shots'), 'phone-stream.png')), game: dataUrl(path.join(folder('shots'), `phone-game-${game}.png`)) }
	const browser = await launch()
	for (const [kind, format] of Object.entries(FORMATS)) {
		const dir = folder('video', kind)
		const parts = ['find', 'languages'].map((part) => {
			const source = path.join(dir, `${part}.mp4`)
			const target = path.join(dir, `${part}-blurred.mp4`)
			// Each box is shrunk and stretched back, which leaves nothing readable.
			let chain = '[0:v]format=yuv444p[v0]'
			const boxes = clips[kind]?.[part] ?? []
			boxes.forEach(([x, y, w, h], i) => {
				chain += `;[v${i}]split[a${i}][b${i}];[b${i}]crop=${w}:${h}:${x}:${y},scale=${Math.max(2, Math.round(w / 11))}:${Math.max(2, Math.round(h / 11))}:flags=area,scale=${w}:${h}:flags=bicubic[c${i}];[a${i}][c${i}]overlay=${x}:${y}:format=yuv444[v${i + 1}]`
			})
			ffmpeg(['-i', source, '-filter_complex', `${chain};[v${boxes.length}]format=yuv420p[out]`, '-map', '[out]', ...encode, '-crf', '12', target])
			return target
		})
		const frames = folder('video', kind, 'switch')
		await switchFrames(browser, format, views, frames)
		const final = path.join(OUT, `remote-jackbox-player-${kind}.mp4`)
		ffmpeg(['-i', parts[0], '-framerate', '30', '-i', path.join(frames, '%04d.png'), '-i', parts[1], '-i', path.join(dir, 'end.mp4'), '-filter_complex',
			'[0:v]setsar=1[a];[1:v]format=yuv420p,setsar=1[b];[2:v]setsar=1[c];[3:v]setsar=1[d];[a][b][c][d]concat=n=4:v=1,format=yuv420p[out]',
			'-map', '[out]', ...encode, '-crf', '19', '-movflags', '+faststart', final])
		// Two pictures a second, to check what is in the clip.
		ffmpeg(['-i', final, '-vf', `fps=2,scale=${format.sheet}`, '-frames:v', '1', path.join(OUT, `${kind}-sheet.png`)])
		console.log(kind, 'built')
	}
	await browser.close()
}

await (command === 'record' ? recordAll(name) : buildAll(name))
process.exit(0)
