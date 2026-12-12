import { speckle, tex } from '../materials/canvas'
import { paintCellularPits } from './cellular-pits'
export function createRustTexture() {
  return tex(
    256,
    (c, s, r) => {
      c.fillStyle = '#8a5a3c'
      c.fillRect(0, 0, s, s)
      speckle(c, s, r, 9000, '#d08a50', '#3a1a0a', 3)
      speckle(c, s, r, 1500, '#2a1a10', '#2a1a10', 12)
      paintCellularPits(c, s, 0x51a7)
    },
    4,
    1,
  )
}
