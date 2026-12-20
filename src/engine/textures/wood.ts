import { speckle, tex } from '../materials/canvas'
export function createWoodTexture() {
  return tex(
    256,
    (c, s, r) => {
      c.fillStyle = '#7a5c3e'
      c.fillRect(0, 0, s, s)
      for (let y = 0; y < s; y += 32) {
        c.fillStyle = `rgba(${(40 + r() * 30) | 0},${(26 + r() * 20) | 0},${(14 + r() * 12) | 0},.35)`
        c.fillRect(0, y, s, 2)
        for (let i = 0; i < 26; i++) {
          const yy = y + 3 + r() * 27,
            x = r() * s,
            w = 20 + r() * 90
          c.strokeStyle = `rgba(${(30 + r() * 40) | 0},${(20 + r() * 26) | 0},${(10 + r() * 16) | 0},${0.08 + r() * 0.16})`
          c.lineWidth = 0.6 + r() * 1.4
          c.beginPath()
          c.moveTo(x, yy)
          c.bezierCurveTo(x + w * 0.3, yy + (r() - 0.5) * 3, x + w * 0.6, yy + (r() - 0.5) * 3, x + w, yy)
          c.stroke()
        }
      }
      speckle(c, s, r, 5000, '#c8a274', '#2a1c10', 2)
    },
    11,
    1,
  )
}
