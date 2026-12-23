import { tex } from '../materials/canvas'

function wrappedSpeckle(c: CanvasRenderingContext2D, s: number, r: () => number, count: number) {
  for (let i = 0; i < count; i++) {
    c.fillStyle = r() > 0.5 ? '#aaa' : '#000'
    c.globalAlpha = 0.05 + r() * 0.12
    const x = r() * s, y = r() * s, w = 1 + r() * 4, h = 1 + r() * 4
    for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s])
      if (x + dx < s && x + dx + w > 0 && y + dy < s && y + dy + h > 0) c.fillRect(x + dx, y + dy, w, h)
  }
  c.globalAlpha = 1
}

export function createRockTexture() {
  return tex(
    256,
    (c, s, r) => {
      c.fillStyle = '#6a6a66'
      c.fillRect(0, 0, s, s)
      // Low-contrast, warped bedding reads as sediment without turning the
      // shared rock material into a high-contrast striped pattern.
      for (let band = 0; band < 7; band++) {
        const base = (band / 7) * s
        c.beginPath()
        for (let x = 0; x <= s; x += 4) {
          const u = x / s
          const y = base + Math.sin(u * Math.PI * 4 + band * 1.17) * 3 + Math.sin(u * Math.PI * 6 - band * 0.73) * 1.2
          if (x === 0) c.moveTo(x, y)
          else c.lineTo(x, y)
        }
        c.strokeStyle = band % 2 ? 'rgba(178,157,129,0.12)' : 'rgba(37,32,28,0.11)'
        c.lineWidth = 2 + (band % 3)
        c.stroke()
      }
      wrappedSpeckle(c, s, r, 9000)
    },
    5,
    1,
  )
}
