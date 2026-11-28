import { speckle, tex } from '../materials/canvas'
export function createGroundTexture() {
  return tex(
    256,
    (c, s, r) => {
      c.fillStyle = '#8a7a5f'
      c.fillRect(0, 0, s, s)
      for (let i = 0; i < 40; i++) {
        c.fillStyle = `rgba(${(120 + r() * 50) | 0},${(100 + r() * 40) | 0},${(70 + r() * 30) | 0},.18)`
        c.beginPath()
        c.arc(r() * s, r() * s, 6 + r() * 26, 0, 7)
        c.fill()
      }
      speckle(c, s, r, 4200, '#c9b58c', '#3a2f20', 3)
      for (let i = 0; i < 22; i++) {
        c.strokeStyle = `rgba(30,24,16,${0.12 + r() * 0.18})`
        c.lineWidth = 0.6 + r() * 1.4
        c.beginPath()
        let x = r() * s,
          y = r() * s
        c.moveTo(x, y)
        for (let k = 0; k < 5; k++) {
          x += (r() - 0.5) * 30
          y += (r() - 0.5) * 30
          c.lineTo(x, y)
        }
        c.stroke()
      }
    },
    1,
    1,
  )
}
