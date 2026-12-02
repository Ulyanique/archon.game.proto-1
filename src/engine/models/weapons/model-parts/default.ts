import * as THREE from 'three'
import { bx } from '../../primitives'
import { bevelBox } from '../bevel-box'
import type { WeaponModelContext } from './context'

export function buildDefault(ctx: WeaponModelContext) {
  const { add, body, w, steel, dark, wood, muzzle } = ctx

  // Ствольная коробка и верхняя планка
  add(bevelBox(body, 0.06, 0.09, w.len, 0, 0, -w.len / 2 + 0.1))
  add(bx(dark, 0.032, 0.01, w.len * 0.55, 0, 0.05, -w.len * 0.25))
  // Цилиндрический ствол и дульный срез
  const barrel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, w.len * 0.5, 12), steel))
  barrel.rotation.x = Math.PI / 2
  barrel.position.set(0, 0.025, -w.len * 0.65)
  // Наклонная рукоять
  const grip = add(bevelBox(dark, 0.05, 0.12, 0.07, 0, -0.1, 0.05))
  grip.rotation.x = -0.14
  // Приклад и затыльник
  add(bevelBox(wood, 0.06, 0.1, 0.25, 0, -0.02, 0.28))
  add(bevelBox(dark, 0.062, 0.104, 0.02, 0, -0.02, 0.405))
  // Наклонный магазин
  const mag = add(bevelBox(dark, 0.035, 0.095, 0.075, 0, -0.1, -w.len * 0.42))
  mag.rotation.x = 0.14
  // Мушка
  add(bx(dark, 0.012, 0.016, 0.012, 0, 0.055, -w.len * 0.88))
  muzzle.position.set(0, 0.025, -w.len)
}
