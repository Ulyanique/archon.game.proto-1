import * as THREE from 'three'

/**
 * Круговая сетка вокруг камеры. Радиусы колец растут по экспоненте: на экране ячейки остаются
 * примерно одного размера, поэтому вода до горизонта обходится десятками тысяч вершин.
 * Приём подсмотрен в webgpu-ocean (iodiot, MIT): https://github.com/iodiot/webgpu-ocean
 */
export function createSeaGrid(radius: number, segments: number, inner = 0.6) {
  const ratio = (2 * Math.PI) / segments
  const rings = Math.ceil(Math.log(radius / inner) / ratio) + 1
  const positions = new Float32Array((1 + rings * segments) * 3)
  for (let r = 0; r < rings; r++) {
    const distance = Math.min(radius, inner * Math.exp(ratio * r))
    for (let s = 0; s < segments; s++) {
      const o = (1 + r * segments + s) * 3
      positions[o] = distance * Math.cos(s * ratio)
      positions[o + 2] = distance * Math.sin(s * ratio)
    }
  }
  const indices = new Uint32Array((segments + (rings - 1) * segments * 2) * 3)
  let n = 0
  const triangle = (a: number, b: number, c: number) => { indices[n++] = a; indices[n++] = b; indices[n++] = c }
  for (let s = 0; s < segments; s++) triangle(0, 1 + ((s + 1) % segments), 1 + s)
  for (let r = 0; r < rings - 1; r++)
    for (let s = 0; s < segments; s++) {
      const next = (s + 1) % segments
      const a = 1 + r * segments + s, b = 1 + r * segments + next
      const c = a + segments, d = b + segments
      triangle(a, b, c)
      triangle(b, d, c)
    }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  return { geometry, ratio }
}
