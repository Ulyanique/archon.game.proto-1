import * as THREE from 'three'
import { mulberry } from '../noise'
export function createCloudTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 256
  const g = c.getContext('2d')!
  const r = mulberry(7)
  for (let i = 0; i < 240; i++) {
    const x = r() * 1024,
      y = 40 + r() * 170,
      w = 90 + r() * 320,
      h = 2 + r() * 9
    const grd = g.createRadialGradient(x, y, 0, x, y, w / 2)
    grd.addColorStop(0, `rgba(255,250,240,${0.16 + r() * 0.3})`)
    grd.addColorStop(1, 'rgba(255,250,240,0)')
    g.fillStyle = grd
    g.beginPath()
    g.ellipse(x, y, w / 2, h, 0, 0, 7)
    g.fill()
  }
  // радиальное затухание: край облачного слоя не должен «обрезаться» линией
  g.globalCompositeOperation = 'destination-in'
  const fade = g.createRadialGradient(512, 128, 0, 512, 128, 512)
  fade.addColorStop(0.45, 'rgba(0,0,0,1)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, 1024, 256)
  g.globalCompositeOperation = 'source-over'
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(6, 6)
  return tex
}
