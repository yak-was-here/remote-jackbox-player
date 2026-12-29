// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SESSION_KEYS, STORAGE_KEYS } from '@/lib/storage'

import { REFRESH_COOLDOWN_MS, TYPING_PAUSE_MS, usePlayer, type PlayerSearch } from './use-player'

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
	it('loads a typed url once typing pauses, and puts it in the address bar', () => {
		vi.useFakeTimers()
		const { result } = renderPlayer()
		act(() => result.current.onDraftChange('twitch.tv/somechannel'))
		expect(result.current.draft).toBe('https://twitch.tv/somechannel')
		expect(navigate).not.toHaveBeenCalled()
		act(() => void vi.advanceTimersByTime(TYPING_PAUSE_MS))
		vi.useRealTimers()
		expect(result.current.resolution).toMatchObject({ kind: 'twitch', channel: 'somechannel' })
		expect(navigate).toHaveBeenLastCalledWith({ to: '/', search: { lang: 'en', streamURL: 'https://twitch.tv/somechannel' } })
	})

	it('leaves a half-typed address alone, and loads a pasted one at once', () => {
		vi.useFakeTimers()
		const { result } = renderPlayer()
		act(() => result.current.onDraftChange('https://d'))
		act(() => void vi.advanceTimersByTime(TYPING_PAUSE_MS * 2))
		expect(navigate).not.toHaveBeenCalled()
		act(() => result.current.onDraftChange('https://twitch.tv/pasted', true))
		expect(navigate).toHaveBeenLastCalledWith({ to: '/', search: { lang: 'en', streamURL: 'https://twitch.tv/pasted' } })
		vi.useRealTimers()
	})

	it('clears the field, the stream and the address bar', () => {
		const { result } = renderPlayer({ streamURL: 'https://twitch.tv/somechannel' })
		act(() => result.current.onClear())
		expect(result.current.draft).toBe('')
		expect(result.current.resolution.kind).toBe('empty')
		expect(navigate).toHaveBeenLastCalledWith({ to: '/', search: { lang: 'en' } })
	})

	it('closes the bar as soon as the url is submitted', () => {
		const { result } = renderPlayer({ streamURL: 'https://twitch.tv/somechannel' })
		act(() => result.current.onDraftFocus())
		act(() => result.current.onSubmit({ preventDefault() {} }))
		expect(result.current.barOpen).toBe(false)
	})

	it('opens Find with the menu closed when there is no stream, and keeps the blank bar', () => {
		const { result } = renderPlayer()
		expect(result.current.findOpen).toBe(true)
		expect(result.current.menuOpen).toBe(false)
		act(() => result.current.onMenu())
		act(() => result.current.onMenu())
		expect(result.current.barOpen).toBe(true)
	})

	it('leaves Find closed for a visit with a stream', () => {
		const { result } = renderPlayer({ streamURL: 'https://twitch.tv/somechannel' })
		expect(result.current.findOpen).toBe(false)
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

describe('usePlayer stream refresh', () => {
	afterEach(() => {
		vi.useRealTimers()
		vi.unstubAllGlobals()
	})

	it('asks Twitch once, however often Refresh is pressed, until the cooldown is over', async () => {
		vi.useFakeTimers()
		const fetched = vi.fn(async (input: string | URL | Request) =>
			Response.json(String(input).includes('/validate') ? { client_id: 'x', login: 'someone', user_id: '1', scopes: [], expires_in: 3600 } : { data: [], pagination: {} }),
		)
		vi.stubGlobal('fetch', fetched)
		localStorage.setItem(STORAGE_KEYS.twitchAuthToken, 'token')
		const searches = () => fetched.mock.calls.filter(([input]) => String(input).includes('/helix/streams')).length
		const { result } = renderPlayer()
		await act(() => vi.advanceTimersByTimeAsync(0))
		const before = searches()
		const refresh = () =>
			act(async () => {
				result.current.onRefreshStreams()
				result.current.onRefreshStreams()
				await vi.advanceTimersByTimeAsync(0)
			})

		await refresh()
		expect(searches()).toBe(before + 1)
		// The answer is in, so only the cooldown is holding it now.
		expect(result.current).toMatchObject({ refreshing: false, refreshHeld: true })

		await act(() => vi.advanceTimersByTimeAsync(REFRESH_COOLDOWN_MS - 1))
		await refresh()
		expect(searches()).toBe(before + 1)

		await act(() => vi.advanceTimersByTimeAsync(1))
		expect(result.current.refreshHeld).toBe(false)
		await refresh()
		expect(searches()).toBe(before + 2)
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
			result.current.onIncludeNaughty(true)
			result.current.onInvertUi(true)
			result.current.onSplit(0.3, true)
		})
		act(() => result.current.onResetSettings())
		expect(result.current).toMatchObject({ includeNaughty: false, invertUi: false, splitRatio: 0.5 })
		expect(result.current.view).not.toBe('swipe')
		expect(localStorage.getItem(STORAGE_KEYS.activeView)).toBeNull()
		expect(localStorage.getItem(STORAGE_KEYS.twitchAuthToken)).toBe('token')
	})

	it('opens How-to without leaving the stream', () => {
		const { result } = renderPlayer({ streamURL: 'https://twitch.tv/somechannel' })
		act(() => result.current.onHowTo())
		expect(result.current.howToOpen).toBe(true)
		expect(result.current.resolution.kind).toBe('twitch')
	})
})

describe('usePlayer languages', () => {
	it('lists the app language until a choice is made, and forgets the choice on reset', () => {
		const { result } = renderPlayer()
		expect(result.current.languageFilter).toEqual(['en'])
		act(() => result.current.onFindLanguage('de'))
		expect(result.current.languageFilter).toEqual(['en', 'de'])
		expect(localStorage.getItem(STORAGE_KEYS.findLanguages)).toBe('en,de')
		act(() => result.current.onFindLanguage('any'))
		expect(localStorage.getItem(STORAGE_KEYS.findLanguages)).toBe('any')

		localStorage.setItem(STORAGE_KEYS.language, 'fr')
		act(() => result.current.onResetSettings())
		expect(result.current.languageFilter).toEqual(['en'])
		expect(localStorage.getItem(STORAGE_KEYS.findLanguages)).toBeNull()
		expect(localStorage.getItem(STORAGE_KEYS.language)).toBeNull()
	})
})

describe('usePlayer failed Twitch sign-in', () => {
	it.each([
		['access_denied', null],
		['server_error', 'status.signInFailed'],
	])('drops a pending find after %s', (error, message) => {
		localStorage.setItem(STORAGE_KEYS.afterAuthAction, 'find ')
		returnFromTwitch(error)
		const { result } = renderPlayer()
		expect(localStorage.getItem(STORAGE_KEYS.afterAuthAction)).toBeNull()
		expect(result.current.statusMessage).toBe(message)
		// Cancelling is an ordinary visit again. A failure stays closed, so its message shows.
		expect(result.current.findOpen).toBe(message === null)
	})

	it('says nothing when the state does not match', () => {
		returnFromTwitch('server_error', 'other')
		const { result } = renderPlayer()
		expect(result.current.statusMessage).toBeNull()
	})
})
