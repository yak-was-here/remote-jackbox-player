import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import { clampSplit, DEFAULT_SPLIT, DIVIDER_PX, DOUBLE_TAP_MS, DRAG_START_PX, SPLIT_KEY_STEP } from '@/lib/split'

import type { PlayerController } from './use-player'

function isSideBySide(): boolean {
	return window.matchMedia('(orientation: landscape)').matches
}

export function SplitDivider({ player }: { player: PlayerController }) {
	const [dragging, setDragging] = useState(false)
	const pressedAt = useRef({ x: 0, y: 0 })
	const moved = useRef(false)
	const tappedAt = useRef<number | null>(null)

	function measure(divider: HTMLElement) {
		const panes = divider.parentElement!.getBoundingClientRect()
		const sideBySide = isSideBySide()
		return { start: sideBySide ? panes.left : panes.top, total: sideBySide ? panes.width : panes.height, sideBySide }
	}

	function ratioAt(event: PointerEvent<HTMLDivElement>): number {
		const { start, total, sideBySide } = measure(event.currentTarget)
		const pointer = sideBySide ? event.clientX : event.clientY
		return clampSplit(pointer - start - DIVIDER_PX / 2, total)
	}

	function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -SPLIT_KEY_STEP : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? SPLIT_KEY_STEP : 0
		if (step === 0) return
		event.preventDefault()
		const { total } = measure(event.currentTarget)
		player.onSplit(clampSplit((player.splitRatio + step) * total, total), true)
	}

	// Counted here rather than with dblclick, which touch screens do not all send.
	function onTap(time: number) {
		if (tappedAt.current !== null && time - tappedAt.current < DOUBLE_TAP_MS) {
			tappedAt.current = null
			player.onSplit(DEFAULT_SPLIT, true)
			return
		}
		tappedAt.current = time
	}

	return (
		<div
			id="splitDivider"
			role="separator"
			tabIndex={0}
			aria-label="Resize panes"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(player.splitRatio * 100)}
			data-dragging={dragging || undefined}
			onKeyDown={onKeyDown}
			onPointerDown={(event) => {
				event.preventDefault()
				event.currentTarget.setPointerCapture(event.pointerId)
				pressedAt.current = { x: event.clientX, y: event.clientY }
				moved.current = false
				setDragging(true)
			}}
			onPointerMove={(event) => {
				if (!dragging) return
				// A tap that wobbles is not a drag.
				moved.current ||= Math.hypot(event.clientX - pressedAt.current.x, event.clientY - pressedAt.current.y) > DRAG_START_PX
				if (moved.current) player.onSplit(ratioAt(event), false)
			}}
			onPointerUp={(event) => {
				if (!dragging) return
				setDragging(false)
				if (!moved.current) return
				tappedAt.current = null
				player.onSplit(ratioAt(event), true)
			}}
			onPointerCancel={() => setDragging(false)}
			// Taps are handled on click, after the press is over. Moving the panes any sooner
			// lets a touch screen click whatever slides under the finger.
			onClick={(event) => {
				if (!moved.current) onTap(event.timeStamp)
			}}
		>
			<span aria-hidden="true" />
		</div>
	)
}
