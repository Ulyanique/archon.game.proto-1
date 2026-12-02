import * as THREE from 'three'
import { bx, std } from '../../primitives'
import { bevelBox } from '../bevel-box'
import type { WeaponModelContext } from './context'

export function buildSniper(ctx: WeaponModelContext) {
  const { add, body, steel, dark, wood, muzzle } = ctx

  // Ложа
  add(bevelBox(body, 0.06, 0.09, 0.88, 0, 0, -0.26))
  // Ствол и дульный тормоз
  const barrel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.48, 12), steel))
  barrel.rotation.x = Math.PI / 2
  barrel.position.set(0, 0.035, -0.5)
  add(bevelBox(dark, 0.036, 0.036, 0.06, 0, 0.035, -0.72))
  // Оптический прицел (трубка + окуляр + линза)
  const scope = add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 12), dark))
  scope.rotation.x = Math.PI / 2
  scope.position.set(0, 0.1, -0.16)
  const lens = add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12), std('#7fa6a0', { r: 0.15, m: 0.3 })))
  lens.rotation.x = Math.PI / 2
  lens.position.set(0, 0.1, -0.3)
  add(bx(dark, 0.045, 0.028, 0.05, 0, 0.1, 0.0))
  // Приклад и затыльник
  add(bevelBox(wood, 0.06, 0.13, 0.28, 0, -0.045, 0.24))
  add(bevelBox(dark, 0.062, 0.134, 0.02, 0, -0.046, 0.38))
  // Сошки
  add(bx(steel, 0.018, 0.09, 0.018, 0.022, -0.1, -0.18))
  muzzle.position.set(0, 0.035, -0.75)
}
