import * as THREE from 'three'
export function createLabelTexture(text: string) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#23362e'
  ctx.fillRect(0, 0, 512, 128)
  ctx.strokeStyle = '#c4bd93'
  ctx.lineWidth = 4
  ctx.strokeRect(8, 8, 496, 112)
  ctx.fillStyle = '#e6dfc0'
  ctx.font = 'bold 44px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 256, 67, 470)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace

  return map
}
