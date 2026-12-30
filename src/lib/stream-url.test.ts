import { describe, expect, it } from 'vitest'

import {
	documentTitleForStream,
	isCompleteAddress,
	normalizeStreamInput,
	resolveStreamInput,
	shareUrl,
	streamCommitAction,
} from './stream-url'
import { layoutForView, toggleStreamInFront } from './views'

describe('stream urls', () => {
	it('knows a whole address from one still being typed', () => {
		for (const whole of ['https://twitch.tv/bob', 'https://www.twitch.tv/b', 'https://example.com/live']) expect(isCompleteAddress(whole)).toBe(true)
		for (const part of ['', 'https://', 'https://d', 'https://twitch.t', 'https://twitch.tv', 'https://twitch.tv/', 'https://www.tw']) expect(isCompleteAddress(part)).toBe(false)
	})

	it('adds https and strips a duplicated protocol', () => {
		expect(normalizeStreamInput('twitch.tv/bob')).toBe('https://twitch.tv/bob')
		expect(normalizeStreamInput('http://example.com/watch')).toBe('https://example.com/watch')
		expect(normalizeStreamInput('https://')).toBe('https://')
	})

	it('recognizes twitch channels, inception, and other urls', () => {
		expect(resolveStreamInput('')).toEqual({ kind: 'empty' })
		expect(resolveStreamInput('https://twitch.tv/CoolName')).toEqual({
			kind: 'twitch',
			value: 'https://twitch.tv/CoolName',
			channel: 'CoolName',
		})
		expect(resolveStreamInput('https://www.twitch.tv/coolname')).toMatchObject({ channel: 'coolname' })
		expect(resolveStreamInput('https://remote-jackbox-player.yak-was-here.com').kind).toBe('howto')
		// Old links to the retired host are still recognized as the app itself.
		expect(resolveStreamInput('https://remote-jackbox-player.isaacyakl.com').kind).toBe('howto')
		expect(resolveStreamInput('https://remote-jackbox-player.vercel.app').kind).toBe('howto')
		expect(resolveStreamInput('https://remote-jackbox-player-git-preview-team-yak-was-here.vercel.app/').kind).toBe('howto')
		expect(resolveStreamInput('https://example.com/live').kind).toBe('unknown')
		expect(resolveStreamInput('https://twitch.tv').kind).toBe('unknown')
	})

	it('commits a real url and clears a partial protocol', () => {
		expect(streamCommitAction('', 'https://twitch.tv/a')).toBe('set')
		expect(streamCommitAction('https://twitch.tv/a', 'https://twitch.tv/a')).toBe('ignore')
		expect(streamCommitAction('https://twitch.tv/a', 'https://')).toBe('clear')
	})

	it('builds a share url without a hash', () => {
		expect(documentTitleForStream('https://twitch.tv/a')).toBe('Remote Jackbox Player - https://twitch.tv/a')
		const shared = new URL(shareUrl('https://remote-jackbox-player.yak-was-here.com', '/', 'https://twitch.tv/a'))
		expect(shared.searchParams.get('streamURL')).toBe('https://twitch.tv/a')
		expect(shared.hash).toBe('')
		const preview = new URL(
			shareUrl('https://remote-jackbox-player-git-preview-team-yak-was-here.vercel.app', '/', 'https://twitch.tv/a'),
		)
		expect(preview.origin).toBe('https://remote-jackbox-player-git-preview-team-yak-was-here.vercel.app')
		expect(preview.searchParams.get('streamURL')).toBe('https://twitch.tv/a')
	})

	it('names the sharer’s language in a shared link', () => {
		const origin = 'https://remote-jackbox-player.yak-was-here.com'
		const german = new URL(shareUrl(origin, '/', 'https://twitch.tv/a', 'de'))
		expect(german.searchParams.get('lang')).toBe('de')
		expect(german.searchParams.get('streamURL')).toBe('https://twitch.tv/a')
		expect(new URL(shareUrl(origin, '/', 'https://twitch.tv/a', 'en')).searchParams.get('lang')).toBe('en')
		expect(shareUrl(origin, '/', '', 'ru')).toBe(`${origin}/?lang=ru`)
	})
})

describe('views', () => {
	it('shows both panes side by side in split view and hides swap controls', () => {
		const layout = layoutForView('split', true)
		expect(layout.playerClass).toContain('flex-row')
		expect(layout.swapVisibility).toBe('never')
	})

	it('stacks swap view and flips which pane is in front', () => {
		const streamFront = layoutForView('swap', true)
		expect(streamFront.streamClass).toContain('z-20')
		expect(streamFront.gameClass).toContain('z-10')
		const gameFront = layoutForView('swap', toggleStreamInFront(true))
		expect(gameFront.gameClass).toContain('z-20')
		expect(gameFront.swapVisibility).toBe('always')
	})

})
