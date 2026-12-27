// Split view's divider. The same sizes are used in input.css.
export const MIN_PANE_PX = 200
export const DIVIDER_PX = 12
export const SPLIT_KEY_STEP = 0.02

/** The stream pane's share of the space, keeping both panes at least MIN_PANE_PX. */
export function clampSplit(streamPx: number, totalPx: number): number {
	if (totalPx <= 0) return 0.5
	const max = Math.max(MIN_PANE_PX, totalPx - MIN_PANE_PX - DIVIDER_PX)
	return Math.min(Math.max(streamPx, MIN_PANE_PX), max) / totalPx
}
