import * as THREE from 'three'
import { Parts, batchStaticAssembly, disposeAssembly } from '../../assemblies'
import { mat } from '../../materials'
import { BOAT } from './config'
export function boatModel() {
  const group = new THREE.Group()
  group.name = BOAT.id
  const p = new Parts()
  p.g.name = 'hull'
  group.add(p.g)
  const metal = mat('metal'),
    dark = mat('dark'),
    wood = mat('wood')
  // Open, tapered hull: bottom, strakes and gunwales; not a solid visual box.
  const stations = [
    { z: -2.35, b: 0.79, y: 0.42 },
    { z: -1.7, b: 0.9, y: 0.47 },
    { z: 0.8, b: 0.9, y: 0.5 },
    { z: 1.55, b: 0.76, y: 0.56 },
    { z: 2.46, b: 0, y: 0.65 },
  ]
  const vertices: number[] = []
  const quad = (a: number[], b: number[], c: number[], d: number[]) => vertices.push(...a, ...b, ...c, ...a, ...c, ...d)
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i],
      b = stations[i + 1]
    for (const side of [-1, 1]) {
      const A = [side * a.b, a.y, a.z],
        B = [side * b.b, b.y, b.z],
        C = [side * b.b * 0.6, -0.34, b.z],
        D = [side * a.b * 0.6, -0.34, a.z]
      if (side > 0) quad(A, B, C, D)
      else quad(D, C, B, A)
      p.beam('rolled-gunwale', metal, A, B, 0.025)
    }
    quad([-a.b * 0.6, -0.34, a.z], [-b.b * 0.6, -0.34, b.z], [b.b * 0.6, -0.34, b.z], [a.b * 0.6, -0.34, a.z])
  }
  const hull = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  hull.computeVertexNormals()
  const hullMat = new THREE.MeshStandardMaterial({ color: '#758c86', metalness: 0.55, roughness: 0.65, side: THREE.DoubleSide })
  const mesh = new THREE.Mesh(hull, hullMat)
  mesh.name = 'open-aluminium-hull'
  mesh.castShadow = mesh.receiveShadow = true
  p.g.add(mesh)
  p.box('transom', metal, [1.56, 0.7, 0.06], [0, 0.06, -2.3])
  p.box('floorboards', wood, [1.05, 0.06, 3.5], [0, -0.14, -0.25])
  for (const z of [-1.28, 0.2, 1.3]) p.box('cross-seat', wood, [z > 1 ? 1.25 : 1.65, 0.08, 0.32], [0, 0.25, z])
  for (const x of [-0.66, 0.66]) for (const z of [-1.3, 0.1]) p.beam('seat-support', metal, [x, -0.12, z], [x, 0.23, z], 0.025)
  const m = new Parts()
  m.box('motor-clamp', dark, [0.42, 0.18, 0.25], [0, 0.4, -2.37])
  m.round('outboard-powerhead', mat('green'), [0.46, 0.5, 0.43], [0, 0.65, -2.56], 0.05)
  m.box('outboard-leg', metal, [0.12, 0.85, 0.14], [0, -0.01, -2.58])
  m.cylinder('propeller-hub', dark, 0.06, 0.17, [0, -0.43, -2.65], [Math.PI / 2, 0, 0])
  for (const angle of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3])
    m.box('propeller-blade', dark, [0.28, 0.05, 0.035], [Math.cos(angle) * 0.1, -0.43 + Math.sin(angle) * 0.1, -2.74], [0, 0, angle])
  m.beam('tiller', dark, [0, 0.7, -2.4], [0.4, 0.62, -1.6], 0.025)
  batchStaticAssembly(m.g)
  const motor = new THREE.Group()
  motor.name = 'outboard'
  motor.position.set(0, 0, -2.4)
  m.g.position.z = 2.4
  motor.add(m.g)
  for (const z of [-1.6, 1.6]) p.box('mooring-cleat', metal, [0.12, 0.08, 0.24], [0.75, 0.49, z])
  batchStaticAssembly(p.g)
  group.add(motor)
  const ropes = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)),
    new THREE.LineBasicMaterial({ color: 0xa89c77 }),
  )
  ropes.frustumCulled = false
  return {
    group,
    motor,
    ropes,
    dispose: () => {
      disposeAssembly(group)
      hull.dispose()
      hullMat.dispose()
      ropes.geometry.dispose()
      ;(ropes.material as THREE.Material).dispose()
    },
    length: BOAT.length,
  }
}
