import type { StudioViewport } from '../viewport'
import type { Thumbnails } from '../library/thumbnails'

/** Живой вьюпорт один на студию; интерфейс обращается к нему только через эту точку. */
interface Live { viewport: StudioViewport; thumbnails: Thumbnails }
let live: Live | null = null
export const setLive = (next: Live | null) => { live = next }
export const viewport = () => live?.viewport ?? null
export const thumbnails = () => live?.thumbnails ?? null
