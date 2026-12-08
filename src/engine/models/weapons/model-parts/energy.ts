import * as THREE from 'three'
import { std } from '../../primitives'
import { bevelBox } from '../bevel-box'
import type { WeaponModelContext } from './context'

export function buildEnergy(ctx: WeaponModelContext) {
  const { add, body, dark, steel, muzzle } = ctx
  const glow = std('#4aff8a', { e: '#4aff8a', ei: 2 })

  // Корпус и наклонная рукоять
  add(bevelBox(body, 0.09, 0.11, 0.34, 0, 0, -0.08))
  const grip = add(bevelBox(dark, 0.05, 0.12, 0.06, 0, -0.1, 0.05))
  grip.rotation.x = -0.14

  // Плазменный сердечник (цилиндр) и рёбра охлаждения
  const core = add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), glow))
  core.rotation.x = Math.PI / 2
  core.position.set(0, 0.068, -0.08)

  add(bevelBox(steel, 0.12, 0.038, 0.038, 0, 0.005, -0.28))
  for (const z of [-0.25, -0.28]) {
    const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 6, 16), steel))
    ring.position.set(0, 0.005, z)
  }

  const emitter = add(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.032, 12), std('#4aff8a', { e: '#4aff8a', ei: 1.6 })))
  emitter.rotation.x = Math.PI / 2
  emitter.position.set(0, 0.005, -0.31)

  muzzle.position.set(0, 0.005, -0.33)
}
