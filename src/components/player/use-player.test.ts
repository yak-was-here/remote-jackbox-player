// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SESSION_KEYS, STORAGE_KEYS } from '@/lib/storage'

import { usePlayer, type PlayerSearch } from './use-player'

const navigate = vi.fn()

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }))

function renderPlayer(search: PlayerSearch = {}) {
	return renderHook(() => usePlayer(search))
}

/** What the head script leaves behind after Twitch returns an error. */
function returnFromTwitch(error: string, state = 'abc') {
	sessionStorage.setItem(SESSION_KEYS.oauthState, 'abc')
	sessionStorage.setItem(SESSION_KEYS.oauthCallback, new URLSearchParams({ error, state }).toString())
}

beforeEach(() => {
	localStorage.clear()
	sessionStorage.clear()
	navigate.mockClear()
})

afterEach(cleanup)

describe('usePlayer stream url', () => {
	it('loads a typed url and puts it in the address bar', () => {
		const { result } = renderPlayer()
		act(() => result.current.onDraftChange('twitch.tv/somechannel'))
		expect(result.current.draft).toBe('https://twitch.tv/somechannel')
		expect(result.current.resolution).toMatchObject({ kind: 'twitch', channel: 'somechannel' })
		expect(navigate).toHaveBeenLastCalledWith({ to: '/', search: { streamURL: 'https://twitch.tv/somechannel' } })
	})

	it('clears the field, the stream and the address bar', () => {
		const { result } = renderPlayer({ streamURL: 'https://twitch.tv/somechannel' })
		act(() => result.current.onClear())
		expect(result.current.draft).toBe('')
		expect(result.current.resolution.kind).toBe('empty')
		expect(navigate).toHaveBeenLastCalledWith({ to: '/', search: {} })
	})

	it('closes the bar as soon as the url is submitted', () => {
		const { result } = renderPlayer()
		act(() => result.current.onDraftFocus())
		act(() => result.current.onSubmit({ preventDefault() {} }))
		expect(result.current.uiOpen).toBe(false)
	})

	it('opens a picked stream in the stream pane and closes the find dialog', () => {
		const { result } = renderPlayer()
		act(() => result.current.onFind())
		expect(result.current.findOpen).toBe(true)
		act(() => result.current.onSwapPanes())
		expect(result.current.streamInFront).toBe(false)
		act(() => result.current.onPickStream('somechannel'))
		expect(result.current.findOpen).toBe(false)
		expect(result.current.streamInFront).toBe(true)
		expect(result.current.menuOpen).toBe(false)
		expect(result.current.resolution).toMatchObject({ kind: 'twitch', channel: 'somechannel' })
	})
})

describe('usePlayer layouts', () => {
	it('remembers the chosen layout', () => {
		const { result } = renderPlayer()
		act(() => result.current.onSelectView('split'))
		expect(result.current.view).toBe('split')
		expect(localStorage.getItem(STORAGE_KEYS.activeView)).toBe('split')
	})

	it('goes back to the defaults on reset, and stays connected to Twitch', () => {
		localStorage.setItem(STORAGE_KEYS.twitchAuthToken, 'token')
		const { result } = renderPlayer()
		act(() => {
			result.current.onSelectView('swipe')
			result.current.onViewerLimit(null)
			result.current.onIncludeNaughty(true)
			result.current.onInvertUi(true)
			result.current.onSplit(0.3, true)
		})
		act(() => result.current.onResetSettings())
		expect(result.current).toMatchObject({ viewerLimit: 8, includeNaughty: false, invertUi: false, splitRatio: 0.5 })
		expect(result.current.view).not.toBe('swipe')
		expect(localStorage.getItem(STORAGE_KEYS.activeView)).toBeNull()
		expect(localStorage.getItem(STORAGE_KEYS.twitchAuthToken)).toBe('token')
	})

	it('opens How-To without leaving the stream', () => {
		const { result } = renderPlayer({ streamURL: 'https://twitch.tv/somechannel' })
		act(() => result.current.onHowTo())
		expect(result.current.howToOpen).toBe(true)
		expect(result.current.resolution.kind).toBe('twitch')
	})
})

describe('usePlayer failed Twitch sign-in', () => {
	it.each([
		['access_denied', null],
		['server_error', 'Twitch sign-in failed. Please try again.'],
	])('drops a pending find after %s', (error, message) => {
		localStorage.setItem(STORAGE_KEYS.afterAuthAction, 'find ')
		returnFromTwitch(error)
		const { result } = renderPlayer()
		expect(localStorage.getItem(STORAGE_KEYS.afterAuthAction)).toBeNull()
		expect(result.current.statusMessage).toBe(message)
		expect(result.current.findOpen).toBe(false)
	})

	it('says nothing when the state does not match', () => {
		returnFromTwitch('server_error', 'other')
		const { result } = renderPlayer()
		expect(result.current.statusMessage).toBeNull()
	})
})
