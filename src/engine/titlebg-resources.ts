import * as THREE from 'three'
export const VIEW = { x: 22, z: 74, yaw: -0.42 }
export function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry()
  const pos: number[] = [],
    nor: number[] = []
  for (const g of list) {
    const p = g.attributes.position as THREE.BufferAttribute
    const n = g.attributes.normal as THREE.BufferAttribute | undefined
    const idx = g.index
    const push = (i: number) => {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      if (n) nor.push(n.getX(i), n.getY(i), n.getZ(i))
    }
    if (idx) for (let i = 0; i < idx.count; i++) push(idx.getX(i))
    else for (let i = 0; i < p.count; i++) push(i)
    g.dispose()
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  if (nor.length) out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  else out.computeVertexNormals()
  return out
}
