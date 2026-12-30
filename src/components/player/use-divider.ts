import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import { DOUBLE_TAP_MS, DRAG_START_PX } from '@/lib/split'

interface DividerActions {
	/** The pointer has dragged the divider to here. `done` once it is let go. */
	onDrag: (event: PointerEvent<HTMLDivElement>, done: boolean) => void
	/** An arrow key: -1 for left or up, 1 for right or down. */
	onStep: (direction: -1 | 1, divider: HTMLDivElement) => void
	/** Tapped twice. */
	onReset: (divider: HTMLDivElement) => void
}

/** What a divider does when it is dragged, tapped twice or moved with the arrow keys. Spread onto it. */
export function useDivider({ onDrag, onStep, onReset }: DividerActions) {
	const [dragging, setDragging] = useState(false)
	const pressedAt = useRef({ x: 0, y: 0 })
	const moved = useRef(false)
	const tappedAt = useRef<number | null>(null)

	return {
		'data-dragging': dragging || undefined,
		onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
			const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : null
			if (direction === null) return
			event.preventDefault()
			onStep(direction, event.currentTarget)
		},
		onPointerDown(event: PointerEvent<HTMLDivElement>) {
			event.preventDefault()
			event.currentTarget.setPointerCapture(event.pointerId)
			pressedAt.current = { x: event.clientX, y: event.clientY }
			moved.current = false
			setDragging(true)
		},
		onPointerMove(event: PointerEvent<HTMLDivElement>) {
			if (!dragging) return
			// A tap that wobbles is not a drag.
			moved.current ||= Math.hypot(event.clientX - pressedAt.current.x, event.clientY - pressedAt.current.y) > DRAG_START_PX
			if (moved.current) onDrag(event, false)
		},
		onPointerUp(event: PointerEvent<HTMLDivElement>) {
			if (!dragging) return
			setDragging(false)
			if (!moved.current) return
			tappedAt.current = null
			onDrag(event, true)
		},
		onPointerCancel() {
			setDragging(false)
		},
		// Taps are handled on click, after the press is over. Moving things any sooner
		// lets a touch screen click whatever slides under the finger. They are counted
		// here rather than with dblclick, which touch screens do not all send.
		onClick(event: { timeStamp: number; currentTarget: HTMLDivElement }) {
			if (moved.current) return
			if (tappedAt.current !== null && event.timeStamp - tappedAt.current < DOUBLE_TAP_MS) {
				tappedAt.current = null
				onReset(event.currentTarget)
				return
			}
			tappedAt.current = event.timeStamp
		},
	}
}
