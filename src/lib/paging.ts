export const MIN_PAGE_SIZE = 2
export const MAX_PAGE_SIZE = 5

// A stream's row, and roughly what Find shows above and below a page of them, in pixels.
const ROW = 72
const AROUND = 330

/** As many streams to a page as a Find dialog, up to 85% of the screen's height, has room for. */
export function pageSizeFor(screenHeight: number): number {
	return Math.min(MAX_PAGE_SIZE, Math.max(MIN_PAGE_SIZE, Math.floor((screenHeight * 0.85 - AROUND) / ROW)))
}
