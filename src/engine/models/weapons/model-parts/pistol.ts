import * as THREE from 'three'
import { bx } from '../../primitives'
import { bevelBox } from '../bevel-box'
import type { WeaponModelContext } from './context'
export function buildPistol(ctx: WeaponModelContext) {
  const { add, steel, body, dark, muzzle } = ctx

  add(bevelBox(steel, 0.05, 0.072, 0.27, 0, 0.015, -0.1))
  // затвор
  add(bevelBox(body, 0.056, 0.048, 0.2, 0, -0.032, -0.07))
  // рамка
  add(bx(dark, 0.048, 0.14, 0.075, 0, -0.1, 0.03))
  // рукоять
  // Скоба с настоящим отверстием вместо сплошного блока.
  {
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.003, 6, 16), dark)
    guard.rotation.y = Math.PI / 2
    guard.position.set(0, -0.063, -0.055)
    add(guard)
  }

  add(bx(steel, 0.006, 0.022, 0.006, 0, -0.054, -0.049))
  // спуск
  // U-образный целик: в просвете остаётся видна мушка.
  add(bx(dark, 0.044, 0.005, 0.016, 0, 0.053, 0.02))

  for (const x of [-0.017, 0.017]) add(bx(dark, 0.01, 0.016, 0.016, x, 0.061, 0.02))

  // Насечки на затворе и окно выброса гильз.
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const cut = add(bx(dark, 0.0015, 0.04, 0.003, side * 0.025, 0.016, 0.021 - i * 0.009))
      cut.rotation.x = -0.18
    }

  add(bx(dark, 0.0015, 0.022, 0.045, 0.0255, 0.024, -0.11))

  add(bx(dark, 0.012, 0.016, 0.012, 0, 0.058, -0.2))
  // мушка
  add(bevelBox(steel, 0.05, 0.062, 0.03, 0, 0.015, -0.25))

  {
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 6, 16), steel)
    crown.position.set(0, 0.015, -0.267)
    add(crown)
    const bore = new THREE.Mesh(new THREE.CircleGeometry(0.009, 16), dark)
    bore.rotation.y = Math.PI
    bore.position.set(0, 0.015, -0.266)
    add(bore)
  }

  muzzle.position.set(0, 0.015, -0.27)
}
