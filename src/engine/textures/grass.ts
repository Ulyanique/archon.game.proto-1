import * as THREE from 'three'
import { mulberry } from '../noise'

export function grassTex(): THREE.CanvasTexture {
  const s = 128
  const cv = document.createElement('canvas')
  cv.width = cv.height = s
  const c = cv.getContext('2d')!
  const r = mulberry(41)
  // Пучок сухих стеблей: тонкие травинки с наклоном, без «кубиков» листвы.
  for (let i = 0; i < 46; i++) {
    const x0 = s * (0.1 + r() * 0.8),
      h = s * (0.45 + r() * 0.5),
      bend = (r() - 0.5) * s * 0.5
    const w = 1 + r() * 2.2
    const g = c.createLinearGradient(x0, s, x0 + bend, s - h)
    g.addColorStop(0, `rgba(${(70 + r() * 40) | 0},${(64 + r() * 34) | 0},${(34 + r() * 24) | 0},0.95)`)
    g.addColorStop(1, `rgba(${(110 + r() * 50) | 0},${(100 + r() * 40) | 0},${(56 + r() * 30) | 0},0.75)`)
    c.strokeStyle = g
    c.lineWidth = w
    c.beginPath()
    c.moveTo(x0, s)
    c.quadraticCurveTo(x0 + bend * 0.4, s - h * 0.55, x0 + bend, s - h)
    c.stroke()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
