import * as THREE from 'three'
import { bx } from '../../primitives'
import { bevelBox } from '../bevel-box'
import type { WeaponModelContext } from './context'

export function buildPistol(ctx: WeaponModelContext) {
  const { add, steel, body, dark, muzzle } = ctx

  // Затвор
  add(bevelBox(steel, 0.05, 0.072, 0.27, 0, 0.015, -0.1))
  // Рамка и подствольная планка Пикатинни
  add(bevelBox(body, 0.056, 0.048, 0.2, 0, -0.032, -0.07))
  add(bx(dark, 0.038, 0.012, 0.085, 0, -0.058, -0.135))
  for (let i = 0; i < 4; i++) add(bx(body, 0.04, 0.004, 0.008, 0, -0.062, -0.105 - i * 0.02))

  // Наклонная рукоять с пяткой магазина и скруглёнными боковыми накладками
  const grip = add(bevelBox(dark, 0.048, 0.14, 0.075, 0, -0.1, 0.03))
  grip.rotation.x = -0.14
  const gripPanel = add(bevelBox(body, 0.052, 0.11, 0.052, 0, -0.098, 0.032))
  gripPanel.rotation.x = -0.14
  const magBase = add(bevelBox(steel, 0.05, 0.014, 0.082, 0, -0.172, 0.04))
  magBase.rotation.x = -0.14

  // Скоба с настоящим отверстием вместо сплошного блока
  {
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.003, 6, 16), dark)
    guard.rotation.y = Math.PI / 2
    guard.position.set(0, -0.063, -0.055)
    add(guard)
  }

  // Спуск и курок
  add(bx(steel, 0.006, 0.022, 0.006, 0, -0.054, -0.049))
  const hammer = add(bx(dark, 0.012, 0.018, 0.014, 0, 0.032, 0.036))
  hammer.rotation.x = 0.35

  // Затворная задержка
  add(bx(dark, 0.006, 0.01, 0.032, -0.029, -0.018, -0.015))

  // U-образный целик с прицельными точками
  add(bx(dark, 0.044, 0.005, 0.016, 0, 0.053, 0.02))
  for (const x of [-0.017, 0.017]) {
    add(bx(dark, 0.01, 0.016, 0.016, x, 0.061, 0.02))
    add(bx(steel, 0.004, 0.004, 0.002, x, 0.062, 0.029))
  }

  // Насечки на затворе и окно выброса гильз
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const cut = add(bx(dark, 0.0015, 0.04, 0.003, side * 0.025, 0.016, 0.021 - i * 0.009))
      cut.rotation.x = -0.18
    }

  add(bx(dark, 0.0015, 0.022, 0.045, 0.0255, 0.024, -0.11))

  // Мушка с контрастной точкой
  add(bx(dark, 0.012, 0.016, 0.012, 0, 0.058, -0.2))
  add(bx(steel, 0.005, 0.005, 0.002, 0, 0.061, -0.193))

  // Дульный срез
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
