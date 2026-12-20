import { tex } from '../materials/canvas'
export function createHazardTexture() {
  return tex(
    128,
    (c, s) => {
      c.fillStyle = '#c9a227'
      c.fillRect(0, 0, s, s)
      c.fillStyle = '#1a1a1a'
      for (let i = -s; i < s * 2; i += 32) {
        c.beginPath()
        c.moveTo(i, 0)
        c.lineTo(i + 16, 0)
        c.lineTo(i + 16 - s, s)
        c.lineTo(i - s, s)
        c.fill()
      }
    },
    7,
    1,
  )
}
