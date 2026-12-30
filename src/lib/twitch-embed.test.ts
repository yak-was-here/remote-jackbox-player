// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { twitchFrames } from './twitch-embed'

describe('twitchFrames', () => {
	it('gives the video its own place, apart from the chat', () => {
		const frames = twitchFrames('some channel', 'example.com', 'Stream chat')
		expect([...frames.children].map((child) => child.id || child.className)).toEqual(['twitchVideo', 'chat-divider-slot', 'twitchChat'])
		expect(frames.querySelector('iframe')?.title).toBe('Stream chat')
		expect(frames.querySelector('iframe')?.src).toBe('https://www.twitch.tv/embed/some%20channel/chat?parent=example.com&darkpopout')
	})
})
