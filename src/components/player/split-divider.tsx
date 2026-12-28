import type { PointerEvent } from 'react'

import { clampSplit, DEFAULT_SPLIT, DIVIDER_PX, SPLIT_KEY_STEP } from '@/lib/split'

import { useDivider } from './use-divider'
import type { PlayerController } from './use-player'

function isSideBySide(): boolean {
	return window.matchMedia('(orientation: landscape)').matches
}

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

export function SplitDivider({ player }: { player: PlayerController }) {
	const handlers = useDivider({
		onDrag: (event, done) => player.onSplit(ratioAt(event), done),
		onStep: (direction, divider) => {
			const { total } = measure(divider)
			player.onSplit(clampSplit((player.splitRatio + direction * SPLIT_KEY_STEP) * total, total), true)
		},
		onReset: () => player.onSplit(DEFAULT_SPLIT, true),
	})

	return (
		<div
			id="splitDivider"
			role="separator"
			tabIndex={0}
			aria-label="Resize panes"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(player.splitRatio * 100)}
			{...handlers}
		>
			<span aria-hidden="true" />
		</div>
	)
}
