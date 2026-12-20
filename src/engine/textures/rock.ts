import { speckle, tex } from '../materials/canvas'
export function createRockTexture() {
  return tex(
    256,
    (c, s, r) => {
      c.fillStyle = '#6a6a66'
      c.fillRect(0, 0, s, s)
      speckle(c, s, r, 9000, '#aaa', '#000', 4)
    },
    5,
    1,
  )
}
