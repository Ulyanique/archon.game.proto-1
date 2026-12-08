import { speckle, tex } from '../materials/canvas'
export function createMetalTexture() {
  return tex(
    256,
    (c, s, r) => {
      c.fillStyle = '#7d8286'
      c.fillRect(0, 0, s, s)
      for (let y = 0; y < s; y += 32) {
        c.fillStyle = 'rgba(0,0,0,.25)'
        c.fillRect(0, y, s, 2)
        for (let x = 8; x < s; x += 48) {
          c.fillStyle = 'rgba(255,255,255,.18)'
          c.beginPath()
          c.arc(x, y + 7, 2, 0, 7)
          c.fill()
        }
      }
      speckle(c, s, r, 9000, '#fff', '#000', 1.4)
      for (let i = 0; i < 30; i++) {
        c.fillStyle = `rgba(120,60,20,${0.08 + r() * 0.15})`
        c.fillRect(r() * s, r() * s, 4 + r() * 20, 6 + r() * 40)
      }
    },
    3,
    1,
  )
}
