// Генерация растровых PWA-иконок 192×192 и 512×512 по геометрии public/icon.svg (4× суперсэмплинг).
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

const BG = [10, 12, 13] // #0a0c0d
const FG = [217, 150, 43] // #d9962b
const ANGLE = (18 * Math.PI) / 180 // обратный поворот для rotate(-18 256 256)
const COS = Math.cos(ANGLE)
const SIN = Math.sin(ANGLE)

// Полигон монолита «A» из icon.svg: M256 110 L330 380 H292 L256 250 L220 380 H182 Z
const POLY = [
  [256, 110],
  [330, 380],
  [292, 380],
  [256, 250],
  [220, 380],
  [182, 380],
]

function inPoly(x, y) {
  let inside = false
  for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) {
    const [xi, yi] = POLY[i]
    const [xj, yj] = POLY[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function inEllipseStroke(x, y) {
  // Эллипс cx=256, cy=256, rx=200, ry=70, stroke-width=14, rotate(-18 256 256)
  const dx = x - 256
  const dy = y - 256
  const u = dx * COS - dy * SIN
  const v = dx * SIN + dy * COS
  // Приближённое знаковое расстояние до эллипса (u/a)^2 + (v/b)^2 = 1
  const a = 200
  const b = 70
  const f = (u * u) / (a * a) + (v * v) / (b * b) - 1
  const gx = (2 * u) / (a * a)
  const gy = (2 * v) / (b * b)
  const grad = Math.hypot(gx, gy)
  if (grad < 1e-6) return false
  const dist = Math.abs(f) / grad
  return dist <= 7.0
}

function renderIcon(size, outPath) {
  const png = new PNG({ width: size, height: size })
  const ss = 4
  const scale = 512 / size
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let hits = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = (px + (sx + 0.5) / ss) * scale
          const y = (py + (sy + 0.5) / ss) * scale
          if (inPoly(x, y) || inEllipseStroke(x, y)) hits++
        }
      }
      const t = hits / (ss * ss)
      const idx = (size * py + px) * 4
      png.data[idx] = Math.round(BG[0] + (FG[0] - BG[0]) * t)
      png.data[idx + 1] = Math.round(BG[1] + (FG[1] - BG[1]) * t)
      png.data[idx + 2] = Math.round(BG[2] + (FG[2] - BG[2]) * t)
      png.data[idx + 3] = 255
    }
  }
  writeFileSync(outPath, PNG.sync.write(png))
}

renderIcon(192, 'public/icon-192.png')
renderIcon(512, 'public/icon-512.png')
console.log('ICONS GENERATED OK: public/icon-192.png, public/icon-512.png')
