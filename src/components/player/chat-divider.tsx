import { useEffect, useRef, useState, type PointerEvent } from 'react'

import { useI18n } from '@/i18n/provider'
import { CHAT_HANDLE_PX, clampChat, SPLIT_KEY_STEP } from '@/lib/split'

import { useDivider } from './use-divider'
import type { PlayerController } from './use-player'

/** How the video and chat are laid out right now, along the line they share. */
function measure(divider: HTMLElement) {
	const frames = divider.closest<HTMLElement>('.twitch-frames')!
	const style = getComputedStyle(frames)
	const rect = frames.getBoundingClientRect()
	const sideBySide = style.flexDirection === 'row'
	const start = sideBySide ? rect.left + parseFloat(style.paddingLeft) : rect.top + parseFloat(style.paddingTop)
	const end = sideBySide ? rect.right - parseFloat(style.paddingRight) : rect.bottom - parseFloat(style.paddingBottom)
	const chat = frames.querySelector('.twitch-chat')!.getBoundingClientRect()
	return { sideBySide, end, total: end - start, width: rect.width, chat: sideBySide ? chat.width : chat.height }
}

function shareFor(chatPx: number, { sideBySide, total, width }: ReturnType<typeof measure>): number {
	return clampChat(chatPx, total, sideBySide, width)
}

/** Sits between the video and the chat, in a place twitchFrames leaves for it. */
export function ChatDivider({ player }: { player: PlayerController }) {
	const { t } = useI18n()
	const ref = useRef<HTMLDivElement>(null)
	const [shown, setShown] = useState({ sideBySide: false, percent: 0 })

	// The sizes start out as the style sheet's, so read back what they came to.
	useEffect(() => {
		const divider = ref.current!
		const observer = new ResizeObserver(() => {
			const { sideBySide, chat, total } = measure(divider)
			setShown({ sideBySide, percent: total > 0 ? Math.round((chat / total) * 100) : 0 })
		})
		const frames = divider.closest('.twitch-frames')!
		observer.observe(frames)
		observer.observe(frames.querySelector('.twitch-chat')!)
		return () => observer.disconnect()
	}, [])

	function chatAt(event: PointerEvent<HTMLDivElement>) {
		const at = measure(event.currentTarget)
		const pointer = at.sideBySide ? event.clientX : event.clientY
		return { at, share: shareFor(at.end - pointer - CHAT_HANDLE_PX / 2, at) }
	}

	const handlers = useDivider({
		onDrag: (event, done) => {
			const { at, share } = chatAt(event)
			player.onChatShare(at.sideBySide, share, done)
		},
		// Moving the divider left or up makes the chat bigger.
		onStep: (direction, divider) => {
			const at = measure(divider)
			player.onChatShare(at.sideBySide, shareFor(at.chat - direction * SPLIT_KEY_STEP * at.total, at), true)
		},
		onReset: (divider) => player.onChatShare(measure(divider).sideBySide, null, true),
	})

	return (
		<div
			ref={ref}
			id="chatDivider"
			role="separator"
			tabIndex={0}
			aria-label={t('pane.resizeChat')}
			aria-orientation={shown.sideBySide ? 'vertical' : 'horizontal'}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={shown.percent}
			{...handlers}
		>
			<span aria-hidden="true" />
		</div>
	)
}
