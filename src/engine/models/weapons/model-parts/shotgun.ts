import * as THREE from 'three'
import { bx } from '../../primitives'
import { bevelBox } from '../bevel-box'
import type { WeaponModelContext } from './context'

export function buildShotgun(ctx: WeaponModelContext) {
  const { add, body, steel, wood, dark, muzzle } = ctx

  // Ствольная коробка и ствол
  add(bevelBox(body, 0.062, 0.08, 0.34, 0, 0.01, -0.06))
  const barrel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.48, 12), steel))
  barrel.rotation.x = Math.PI / 2
  barrel.position.set(0, 0.022, -0.4)
  // Магазин-трубка
  const tube = add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 10), steel))
  tube.rotation.x = Math.PI / 2
  tube.position.set(0, -0.022, -0.36)
  // Цевьё с насечками
  add(bevelBox(wood, 0.058, 0.062, 0.23, 0, -0.043, -0.46))
  // Приклад и затыльник
  add(bevelBox(wood, 0.06, 0.11, 0.26, 0, -0.05, 0.18))
  add(bevelBox(dark, 0.062, 0.115, 0.022, 0, -0.052, 0.31))
  // Мушка
  add(bx(dark, 0.01, 0.016, 0.012, 0, 0.046, -0.61))
  muzzle.position.set(0, 0.022, -0.64)
}
