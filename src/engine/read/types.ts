/** A piece of text and where it sits on the page. */
export type Word = { text: string; x0: number; x1: number; y0: number; y1: number; page: number; sure?: number }
/** Rows of cells, however the file came. `places` says where each row was, for a page that has a picture. */
export type Grid = { rows: string[][]; places: ({ page: number; y0: number; y1: number } | null)[] }
