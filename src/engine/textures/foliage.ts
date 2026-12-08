import * as THREE from 'three'
import { mulberry } from '../noise'
export function createFoliageTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const r = mulberry(671)
  for (let i = 0; i < 58; i++) {
    ctx.fillStyle = ['#677b36', '#788c42', '#4b682e', '#92a45b'][i % 4]
    const x = 12 + r() * 104,
      y = 10 + r() * 108
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(r() * Math.PI)
    ctx.beginPath()
    ctx.ellipse(0, 0, 4 + r() * 3, 8 + r() * 5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace

  return map
}
