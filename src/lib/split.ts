// Split view's divider. The same sizes are used in input.css.
export const MIN_PANE_PX = 200
export const DIVIDER_PX = 12
export const SPLIT_KEY_STEP = 0.02
export const DEFAULT_SPLIT = 0.5
// Moving the pointer less than this is a tap, and two taps this close together reset the split.
export const DRAG_START_PX = 4
export const DOUBLE_TAP_MS = 400

/** The stream pane's share of the space, keeping both panes at least MIN_PANE_PX. */
export function clampSplit(streamPx: number, totalPx: number): number {
	if (totalPx <= 0) return DEFAULT_SPLIT
	const max = Math.max(MIN_PANE_PX, totalPx - MIN_PANE_PX - DIVIDER_PX)
	return Math.min(Math.max(streamPx, MIN_PANE_PX), max) / totalPx
}
