import { speckle, tex } from '../materials/canvas'
export function createConcreteTexture() {
  return tex(
    256,
    (c, s, r) => {
      c.fillStyle = '#9d9e9a'
      c.fillRect(0, 0, s, s)
      // крупные пятна влаги/выцветания: без них стена читалась «досками» из-за вертикальных полос
      for (let i = 0; i < 26; i++) {
        const x = r() * s,
          y = r() * s,
          rr = 12 + r() * 42
        const g = c.createRadialGradient(x, y, 0, x, y, rr)
        const dark = r() > 0.45
        g.addColorStop(0, dark ? 'rgba(52,46,38,.16)' : 'rgba(226,220,206,.14)')
        g.addColorStop(1, 'rgba(0,0,0,0)')
        c.fillStyle = g
        c.beginPath()
        c.arc(x, y, rr, 0, 7)
        c.fill()
      }
      speckle(c, s, r, 14000, '#fff', '#111', 1.5)
      // шов между панелями: одна линия на тайл, тонкая и не по центру
      c.strokeStyle = 'rgba(20,16,12,.35)'
      c.lineWidth = 1.5
      c.beginPath()
      c.moveTo(0, 3)
      c.lineTo(s, 3)
      c.moveTo(3, 0)
      c.lineTo(3, s)
      c.stroke()
    },
    3,
    2,
  )
}
