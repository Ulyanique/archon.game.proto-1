import * as THREE from 'three'
import { mulberry } from '../noise'

export function tex(
  size: number,
  draw: (c: CanvasRenderingContext2D, s: number, r: () => number) => void,
  seed: number,
  repeat = 1,
): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const c = cv.getContext('2d')!
  draw(c, size, mulberry(seed))
  const t = new THREE.CanvasTexture(cv)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  t.repeat.set(repeat, repeat)
  return t
}

export const speckle = (c: CanvasRenderingContext2D, s: number, r: () => number, n: number, light: string, dark: string, maxSz = 3) => {
  for (let i = 0; i < n; i++) {
    c.fillStyle = r() > 0.5 ? light : dark
    c.globalAlpha = 0.05 + r() * 0.12
    c.fillRect(r() * s, r() * s, 1 + r() * maxSz, 1 + r() * maxSz)
  }
  c.globalAlpha = 1
}
