import { hash2 } from '../noise'

export const CARPET = { width: 192, height: 256 } as const
type Tone = readonly [number, number, number]
export interface CarpetPalette { field: Tone; figure: Tone; border: Tone; line: Tone }

/** Тканый ковёр с собственным ступенчатым узором: кайма, ромбы поля и мелкая зубчатка по краю. */
export function carpetPixels({ field, figure, border, line }: CarpetPalette) {
  const { width, height } = CARPET, data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    // Узор держится на клетках по четыре нити: так его и ткут.
    const cx = Math.floor(x / 4), cy = Math.floor(y / 4), W = width / 4, H = height / 4, edge = Math.min(cx, cy, W - 1 - cx, H - 1 - cy)
    const mx = Math.abs(cx - (W - 1) / 2), my = Math.abs(((cy + 0.5) % 16) - 8), diamond = Math.floor(mx + my)
    let tone = field
    if (edge < 2) tone = border
    else if (edge === 2 || edge === 7) tone = line
    else if (edge < 7) tone = (cx + cy) % 6 < 2 && edge > 3 ? figure : border
    else if (diamond === 11 || diamond === 5) tone = line
    else if (diamond < 4 || (diamond > 6 && diamond < 10 && (cx + cy) % 2 === 0)) tone = figure
    const thread = 0.86 + 0.14 * Math.sin((y + 0.5) * Math.PI) ** 2 + (hash2(x, y, 17) - 0.5) * 0.2 + (hash2(cx, cy, 29) - 0.5) * 0.12, i = (y * width + x) * 4
    for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, tone[c]! * thread))
    data[i + 3] = 255
  }
  return data
}
