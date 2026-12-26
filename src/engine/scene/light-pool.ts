import * as THREE from 'three'
import { tuneLampShadow } from './lamp-shadow'
import type { LightShape } from './types'

export interface SceneLamp { id: string; shape: LightShape; color: THREE.Color; level: number; enabled: boolean; position: THREE.Vector3; direction: THREE.Vector3; phase: number }
interface Slot { light: THREE.PointLight | THREE.SpotLight; lamp: SceneLamp | null; fade: number }
export const LIGHT_POOL = { point: 8, spot: 4, pointShadows: 2, spotShadows: 2 } as const

/**
 * В уровне может быть сколько угодно ламп, но на GPU активны ближайшие.
 * Число источников постоянно, поэтому шейдеры не перекомпилируются на ходу.
 */
export class LightPool {
  private readonly slots: Slot[] = []
  private assignIn = 0
  private shadowTurn = 0
  private time = 0

  constructor(private readonly parent: THREE.Object3D, private readonly lamps: readonly SceneLamp[]) {
    for (const type of ['point', 'spot'] as const) {
      const own = lamps.filter((lamp) => lamp.shape.type === type)
      const shadowed = Math.min(own.filter((lamp) => lamp.shape.shadow).length, type === 'point' ? LIGHT_POOL.pointShadows : LIGHT_POOL.spotShadows)
      for (let i = 0; i < Math.min(own.length, LIGHT_POOL[type]); i++) {
        const light = type === 'spot' ? new THREE.SpotLight('#ffffff', 0, 10, 0.8, 0.45, 2) : new THREE.PointLight('#ffffff', 0, 10, 2)
        light.castShadow = i < shadowed
        tuneLampShadow(light)
        light.shadow.autoUpdate = false; light.shadow.needsUpdate = true
        parent.add(light)
        if (light instanceof THREE.SpotLight) parent.add(light.target)
        this.slots.push({ light, lamp: null, fade: 0 })
      }
    }
  }

  private assign(viewer: THREE.Vector3) {
    for (const spot of [false, true]) {
      const slots = this.slots.filter((slot) => slot.light instanceof THREE.SpotLight === spot)
      const wanted = this.lamps.filter((lamp) => lamp.enabled && (lamp.shape.type === 'spot') === spot)
        .map((lamp) => ({ lamp, distance: Math.max(0, lamp.position.distanceTo(viewer) - lamp.shape.range * 0.5) }))
        .sort((a, b) => a.distance - b.distance).slice(0, slots.length).map((item) => item.lamp)
      for (const slot of slots) if (slot.lamp && !wanted.includes(slot.lamp)) { slot.lamp = null; slot.fade = 0 }
      const free = wanted.filter((lamp) => !slots.some((slot) => slot.lamp === lamp))
      // Сначала лампы с тенями получают слоты с тенями.
      for (const lamp of free.sort((a, b) => Number(b.shape.shadow) - Number(a.shape.shadow))) {
        const slot = slots.find((item) => !item.lamp && item.light.castShadow === lamp.shape.shadow) ?? slots.find((item) => !item.lamp)
        if (slot) { slot.lamp = lamp; slot.fade = 0; slot.light.shadow.needsUpdate = true }
      }
    }
  }

  update(dt: number, viewer: THREE.Vector3) {
    this.time += dt
    this.assignIn -= dt
    if (this.assignIn <= 0) { this.assignIn = 0.25; this.assign(viewer) }
    const shadowed = this.slots.filter((slot) => slot.light.castShadow && slot.lamp)
    // Тени ламп обновляются по очереди: стоимость кадра не растёт с числом источников.
    if (shadowed.length) shadowed[this.shadowTurn++ % shadowed.length].light.shadow.needsUpdate = true
    for (const { light, lamp } of this.slots) {
      if (!lamp) { light.intensity = 0; continue }
      const slot = this.slots.find((item) => item.light === light)!
      slot.fade = Math.min(1, slot.fade + dt * 4)
      const t = this.time * 9 + lamp.phase
      const noise = lamp.shape.flicker ? 1 - lamp.shape.flicker * (0.5 + 0.5 * Math.sin(t) * Math.sin(t * 1.73 + 2) + (Math.sin(t * 0.37) > 0.93 ? 0.6 : 0)) : 1
      light.position.copy(lamp.position)
      light.color.copy(lamp.color)
      light.distance = light.shadow.camera.far = lamp.shape.range
      light.intensity = lamp.level * Math.max(0, noise) * slot.fade
      if (light instanceof THREE.SpotLight) { light.angle = (lamp.shape.angle * Math.PI) / 360; light.target.position.copy(lamp.position).add(lamp.direction) }
    }
  }
  get size() { return this.slots.length }
  invalidate() { this.assignIn = 0 }
  dispose() { for (const { light } of this.slots) { light.removeFromParent(); if (light instanceof THREE.SpotLight) light.target.removeFromParent(); light.dispose() } this.slots.length = 0; void this.parent }
}
