export interface TwitchEmbedPlayer {
	play(): void
	isPaused(): boolean
}

export interface TwitchEmbedInstance {
	addEventListener(event: string, listener: () => void): void
	getPlayer(): TwitchEmbedPlayer
}

export interface TwitchEmbedOptions {
	allowfullscreen?: boolean
	width: string | number
	height: string | number
	channel: string
	theme?: 'dark' | 'light'
	layout?: 'video' | 'video-with-chat'
	autoplay?: boolean
}

export interface TwitchEmbedConstructor {
	new (elementId: string, options: TwitchEmbedOptions): TwitchEmbedInstance
	VIDEO_READY: string
}

declare global {
	interface Window {
		Twitch?: {
			Embed: TwitchEmbedConstructor
		}
	}
}

/**
 * The video's place and the chat, as two frames. Twitch only starts a video that nothing covers,
 * and the app's buttons float over the lower part of the pane, which is chat.
 */
export function twitchFrames(channel: string, parent: string, chatTitle: string): HTMLDivElement {
	const video = document.createElement('div')
	video.id = 'twitchVideo'
	video.className = 'twitch-video'
	// A new frame each time: changing the address of an old one would add to the back button's history.
	const chat = document.createElement('iframe')
	chat.id = 'twitchChat'
	chat.title = chatTitle
	chat.className = 'twitch-chat'
	chat.src = `https://www.twitch.tv/embed/${encodeURIComponent(channel)}/chat?parent=${encodeURIComponent(parent)}&darkpopout`
	// The app puts its resize handle in here.
	const divider = document.createElement('div')
	divider.className = 'chat-divider-slot'
	const frames = document.createElement('div')
	frames.className = 'twitch-frames'
	frames.append(video, divider, chat)
	return frames
}

let embedPromise: Promise<void> | null = null

export function loadTwitchEmbed(): Promise<void> {
	if (typeof window === 'undefined') return Promise.resolve()
	if (window.Twitch?.Embed) return Promise.resolve()
	if (embedPromise) return embedPromise
	embedPromise = new Promise((resolve, reject) => {
		const existing = document.getElementById('ttvEmbedScript')
		if (existing) {
			existing.addEventListener('load', () => resolve(), { once: true })
			existing.addEventListener('error', () => reject(new Error('Twitch embed failed to load')), { once: true })
			return
		}
		const script = document.createElement('script')
		script.id = 'ttvEmbedScript'
		script.src = 'https://embed.twitch.tv/embed/v1.js'
		script.async = true
		script.onload = () => resolve()
		script.onerror = () => {
			embedPromise = null
			reject(new Error('Twitch embed failed to load'))
		}
		document.body.appendChild(script)
	})
	return embedPromise
}
