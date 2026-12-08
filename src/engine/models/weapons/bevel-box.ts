import * as THREE from 'three'

export function bevelBox(m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
  const b = 0.003,
    hw = w / 2 - b,
    hh = h / 2 - b
  const shape = new THREE.Shape()
  shape.moveTo(-hw, -hh)
  shape.lineTo(hw, -hh)
  shape.lineTo(hw, hh)
  shape.lineTo(-hw, hh)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d - 2 * b,
    bevelEnabled: true,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: 1,
    steps: 1,
    curveSegments: 1,
  })
  geo.translate(0, 0, -d / 2 + b)
  const mesh = new THREE.Mesh(geo, m)
  mesh.position.set(x, y, z)
  return mesh
}
