import * as THREE from 'three'
import { mat } from '../materials'

export interface LanternModel { group: THREE.Group; glass: THREE.Mesh; light: THREE.PointLight }
let parts: { base: THREE.BufferGeometry; glass: THREE.BufferGeometry; cap: THREE.BufferGeometry; handle: THREE.BufferGeometry; rib: THREE.BufferGeometry } | null = null
const geometry = () => (parts ??= {
  base: new THREE.CylinderGeometry(0.085, 0.1, 0.07, 14), glass: new THREE.CylinderGeometry(0.058, 0.066, 0.15, 14),
  cap: new THREE.CylinderGeometry(0.03, 0.082, 0.05, 14), handle: new THREE.TorusGeometry(0.075, 0.006, 6, 18, Math.PI), rib: new THREE.CylinderGeometry(0.005, 0.005, 0.16, 5),
})
/** Собран из старой посуды: жестяное дно, банка вместо стекла, проволочная ручка. */
export function lanternModel(): LanternModel {
  const g = geometry(), group = new THREE.Group()
  const add = (shape: THREE.BufferGeometry, material: THREE.Material, y: number, x = 0, z = 0) => { const mesh = new THREE.Mesh(shape, material); mesh.position.set(x, y, z); mesh.castShadow = false; mesh.receiveShadow = true; group.add(mesh); return mesh }
  add(g.base, mat('rust'), 0.035)
  const glass = add(g.glass, mat('dark'), 0.145)
  add(g.cap, mat('metal'), 0.245)
  add(g.handle, mat('metal'), 0.262)
  for (let i = 0; i < 4; i++) add(g.rib, mat('metal'), 0.145, Math.cos(i * 1.571 + 0.4) * 0.072, Math.sin(i * 1.571 + 0.4) * 0.072)
  const light = new THREE.PointLight(0xffb566, 0, 15, 1.6)
  // Источник выше корпуса: круг света ровный, и видно, где кончается безопасное место.
  light.position.y = 1.25
  group.add(light)
  return { group, glass, light }
}
