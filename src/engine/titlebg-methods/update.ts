import * as THREE from 'three'
import { heightAt } from '../terrain'
import type { TitleBackdrop } from '../titlebg'
import { VIEW } from '../titlebg-resources'
export function TitleBackdropUpdate(this: TitleBackdrop, dt: number): void {
  if (!this.ready) return
  if (!this.reducedMotion) this.runtime.time += dt
  const t = this.reducedMotion ? 1.5 : this.runtime.time
  // медленный дрейф камеры + параллакс от выбранного режима
  const drift = Math.sin(t * 0.07) * 0.55
  const lift = this.runtime.target === 0 ? 0 : this.runtime.target === 1 ? 1 : 0.5
  this.runtime.look.set(VIEW.x, heightAt(VIEW.x, VIEW.z) + 3.6, VIEW.z)
  const camX = VIEW.x - drift * 0.6 + lift * 12
  const camZ = VIEW.z + 1.2 + Math.sin(t * 0.05) * 0.8 - lift * 10
  const camY = heightAt(camX, camZ) + 3.6 + lift * 5 + Math.sin(t * 0.11) * 0.06
  this.cam.position.lerp(new THREE.Vector3(camX, camY, camZ), this.reducedMotion ? 1 : Math.min(1, dt * 0.9))
  const yaw = VIEW.yaw + Math.sin(t * 0.045) * 0.02 + lift * 0.12
  this.cam.rotation.set(-0.045 + Math.sin(t * 0.09) * 0.006, yaw, 0, 'YXZ')
  // атмосфера: закат, медленно переходящий в сумерки
  // 17:30 — солнце низко над горизонтом: тёплый закат, но ещё видно силуэты
  const hours = 17.5 + Math.sin(t / 220) * 0.35
  this.atmo.storm = 0.18 + Math.sin(t * 0.02) * 0.1
  this.atmo.update(this.cam.position, hours, 0, this.reducedMotion ? 0 : dt)
  // костёр: живое пламя и дрожащий свет
  if (this.fire) {
    const f = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 27.3) * 0.05
    this.fire.flame.scale.set(1 + Math.sin(t * 9) * 0.08, f, 1 + Math.cos(t * 7) * 0.08)
    this.fire.flame2.scale.set(1 + Math.cos(t * 13) * 0.1, 0.9 + Math.sin(t * 17) * 0.12, 1)
    this.fire.light.intensity = 20 + Math.sin(t * 13) * 4 + Math.sin(t * 31) * 2.5
    this.fire.flame.rotation.y = t * 0.7
  }
  for (const l of this.runtime.lampGlow) if (l !== this.fire?.light) l.intensity = 9 + Math.sin(t * 3) * 0.3
  // маяк на шпиле
  this.runtime.beaconT += dt
  if (this.runtime.beaconT > 2.6) this.runtime.beaconT = 0
  // люди: дыхание и лёгкое покачивание
  for (const a of this.runtime.actors) {
    if (a.legs.length) {
      const breathe = Math.sin(t * 1.4 + a.ph) * 0.03
      for (const l of a.legs) l.rotation.x = breathe
      for (const arm of a.arms) arm.rotation.x = -0.12 + Math.sin(t * 1.1 + a.ph) * 0.04
    }
  }
  // птицы: круги в небе
  for (const b of this.runtime.birds) {
    const p = t * 0.12 * b.r + b.ph
    b.g.position.x = VIEW.x - 60 + Math.cos(p) * 130
    b.g.position.z = VIEW.z - 120 + Math.sin(p) * 90
    b.g.position.y = heightAt(VIEW.x, VIEW.z) + 42 + Math.sin(t * 0.5 + b.ph) * 3
    b.g.rotation.y = -p + Math.PI / 2
    const flap = Math.sin(t * 7 + b.ph) * 0.5
    b.g.children[0].rotation.z = flap
    b.g.children[1].rotation.z = -flap
  }
  if (this.runtime.cloud) this.runtime.cloud.rotation.y = t * 0.004
}
