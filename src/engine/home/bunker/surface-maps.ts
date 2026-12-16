import * as THREE from 'three'
import { mulberry } from '../../noise'

export interface BunkerSurfaceMaps {
  concreteBump: THREE.CanvasTexture
  concreteRoughness: THREE.CanvasTexture
  steelBump: THREE.CanvasTexture
  steelRoughness: THREE.CanvasTexture
}

let cache: BunkerSurfaceMaps | null = null

function grayscaleTexture(seed: number, base: number, spread: number, direction: 'concrete' | 'steel') {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  const random = mulberry(seed)
  context.fillStyle = `rgb(${base},${base},${base})`
  context.fillRect(0, 0, size, size)

  // Sparse 4 px micro-variation is cheap to generate and stays visually subordinate to the albedo.
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const directional = direction === 'steel' ? Math.sin((y / size) * Math.PI * 2 * 42) * 2 : 0
      const value = Math.max(0, Math.min(255, Math.round(base + directional + (random() - 0.5) * spread)))
      context.fillStyle = `rgb(${value},${value},${value})`
      context.fillRect(x, y, 4, 4)
    }
  }

  if (direction === 'concrete') {
    // Small pinholes and their shallow raised rims give the poured panels subtle micro-relief.
    for (let n = 0; n < 150; n++) {
      const x = random() * size, y = random() * size, radius = 0.6 + random() * 1.5
      context.fillStyle = 'rgba(35,35,35,0.15)'
      context.beginPath(); context.arc(x, y, radius + 0.7, 0, Math.PI * 2); context.fill()
      context.fillStyle = 'rgba(245,245,245,0.12)'
      context.beginPath(); context.arc(x + 0.4, y - 0.4, radius, 0, Math.PI * 2); context.fill()
    }
  } else {
    // Fine lathe marks remain directional and low contrast.
    context.globalAlpha = 0.08
    context.strokeStyle = '#eeeeee'
    for (let y = 0; y < size; y += 7) {
      context.beginPath(); context.moveTo(0, y); context.lineTo(size, y + 1); context.stroke()
    }
    context.globalAlpha = 1
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.NoColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

export function bunkerSurfaceMaps(): BunkerSurfaceMaps {
  if (cache) return cache
  cache = {
    concreteBump: grayscaleTexture(7201, 128, 7, 'concrete'),
    concreteRoughness: grayscaleTexture(7202, 213, 15, 'concrete'),
    steelBump: grayscaleTexture(7203, 128, 4, 'steel'),
    steelRoughness: grayscaleTexture(7204, 142, 22, 'steel'),
  }
  return cache
}
