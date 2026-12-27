import { useState, type KeyboardEvent, type PointerEvent } from 'react'

import { clampSplit, DIVIDER_PX, SPLIT_KEY_STEP } from '@/lib/split'

import type { PlayerController } from './use-player'

function isSideBySide(): boolean {
	return window.matchMedia('(orientation: landscape)').matches
}

export function SplitDivider({ player }: { player: PlayerController }) {
	const [dragging, setDragging] = useState(false)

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
				setDragging(true)
			}}
			onPointerMove={(event) => {
				if (dragging) player.onSplit(ratioAt(event), false)
			}}
			onPointerUp={(event) => {
				if (!dragging) return
				setDragging(false)
				player.onSplit(ratioAt(event), true)
			}}
			onPointerCancel={() => setDragging(false)}
		>
			<span aria-hidden="true" />
		</div>
	)
}
