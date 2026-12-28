// Split view's divider. The same sizes are used in input.css.
export const MIN_PANE_PX = 200
export const DIVIDER_PX = 12
export const SPLIT_KEY_STEP = 0.02
export const DEFAULT_SPLIT = 0.5
// Moving the pointer less than this is a tap, and two taps this close together reset the split.
export const DRAG_START_PX = 4
export const DOUBLE_TAP_MS = 400

// The divider between the video and its chat. input.css has the same sizes.
export const CHAT_HANDLE_PX = 12
// The handle, and the gap that keeps it off the video.
export const CHAT_GAP_PX = CHAT_HANDLE_PX + 4
export const MIN_CHAT_PX = 160
// Twitch stops a video narrower or shorter than this.
export const MIN_VIDEO_WIDTH_PX = 300
export const MIN_VIDEO_HEIGHT_PX = 150

/**
 * The chat's share of the room it splits with the video. Beside the video, both keep a smallest
 * width. Below it, the video is never taller than its 16:9 shape at `width`, as more would only
 * add black bars and reach under the floating buttons.
 */
export function clampChat(chatPx: number, totalPx: number, sideBySide: boolean, width: number): number {
	if (totalPx <= 0) return 0
	const most = Math.max(0, totalPx - CHAT_GAP_PX - (sideBySide ? MIN_VIDEO_WIDTH_PX : MIN_VIDEO_HEIGHT_PX))
	const least = sideBySide ? MIN_CHAT_PX : Math.max(0, totalPx - CHAT_GAP_PX - (width * 9) / 16)
	return Math.min(Math.max(chatPx, least), most) / totalPx
}

/** The stream pane's share of the space, keeping both panes at least MIN_PANE_PX. */
export function clampSplit(streamPx: number, totalPx: number): number {
	if (totalPx <= 0) return DEFAULT_SPLIT
	const max = Math.max(MIN_PANE_PX, totalPx - MIN_PANE_PX - DIVIDER_PX)
	return Math.min(Math.max(streamPx, MIN_PANE_PX), max) / totalPx
}
