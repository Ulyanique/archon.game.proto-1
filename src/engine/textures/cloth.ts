import { tex } from '../materials/canvas'
export function createClothTexture() {
  return tex(
    128,
    (c, s, r) => {
      c.fillStyle = '#6a6252'
      c.fillRect(0, 0, s, s)
      for (let i = 0; i < s; i += 2) {
        c.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`
        c.fillRect(i, 0, 1, s)
      }
    },
    6,
    1,
  )
}
