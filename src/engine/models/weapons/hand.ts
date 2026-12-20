import * as THREE from 'three'
import { batchWeaponParts } from './batching'

// ───── оружие от первого лица ─────
/** Рука: предплечье в рукаве, кисть в перчатке, большой палец и пальцы на рукояти.
 *  Без руки оружие читается как «летающая палка», поэтому она часть каждой модели. */
// Общая геометрия фаланг: скруглённые концы без отдельных сфер на каждом суставе.
export const FINGER = new THREE.CapsuleGeometry(1, 1, 6, 12)

export const SLEEVE = new THREE.CylinderGeometry(0.042, 0.064, 1, 16)
const CUFF = new THREE.CylinderGeometry(0.045, 0.043, 0.048, 16)

export const UP = new THREE.Vector3(0, 1, 0)

export function roundedSegment(m: THREE.Material, from: number[], to: number[], radius: number) {
  const a = new THREE.Vector3(...from),
    b = new THREE.Vector3(...to)
  const delta = b.clone().sub(a)
  const mesh = new THREE.Mesh(FINGER, m)
  mesh.position.copy(a).add(b).multiplyScalar(0.5)
  mesh.scale.set(radius, delta.length() / 3 + radius * 0.4, radius)
  mesh.quaternion.setFromUnitVectors(UP, delta.normalize())
  return mesh
}

export function hand(skin: THREE.Material, glove: THREE.Material, o: { side?: 1 | -1 } = {}) {
  const g = new THREE.Group(),
    side = o.side ?? 1
  // Ладонь остаётся на рукояти; вниз поворачивается только предплечье, а не весь хват.
  const palm = new THREE.Mesh(FINGER, glove)
  palm.scale.set(0.028, 0.032, 0.042)
  palm.rotation.z = -side * 0.12
  g.add(palm)
  const wrist = new THREE.Vector3(0, -0.02, 0.012)
  // Локоть уходит назад к игроку и за нижний край, а не висит обрубком под цевьём.
  const elbow = side === -1 ? new THREE.Vector3(-0.14, -0.42, 0.55) : new THREE.Vector3(0.01, -0.35, 0.27)
  const dir = wrist.clone().sub(elbow).normalize()
  const sleeve = new THREE.Mesh(SLEEVE, glove)
  sleeve.position.copy(wrist).add(elbow).multiplyScalar(0.5)
  sleeve.scale.y = wrist.distanceTo(elbow)
  sleeve.quaternion.setFromUnitVectors(UP, dir)
  g.add(sleeve)
  const cuff = new THREE.Mesh(CUFF, glove)
  cuff.position.copy(wrist).addScaledVector(dir, -0.02)
  cuff.quaternion.copy(sleeve.quaternion)
  g.add(cuff)
  for (let i = 0; i < 4; i++) {
    const y = 0.043 - i * 0.024
    const index = i === 0
    const bend = [-side * 0.014, y, index ? -0.082 : -0.052]
    g.add(roundedSegment(glove, [side * 0.01, y, -0.018], bend, index ? 0.0095 : 0.011))
    g.add(roundedSegment(skin, bend, [-side * (index ? 0.032 : 0.052), y - 0.004, index ? -0.088 : -0.05], 0.009))
  }
  // Большой палец плотно обхватывает рукоять с противоположной стороны.
  g.add(roundedSegment(glove, [-side * 0.008, 0.032, 0.02], [-side * 0.038, 0.042, 0.012], 0.0125))
  g.add(roundedSegment(skin, [-side * 0.038, 0.042, 0.012], [-side * 0.045, 0.028, -0.022], 0.0105))
  batchWeaponParts(g)
  return g
}
