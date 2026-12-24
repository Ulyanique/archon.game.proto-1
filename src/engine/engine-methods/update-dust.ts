import { mineSectionAt } from '../subsurface/layout'
import { waterAt } from '../water/column'
import * as THREE from 'three'
import { X } from '../ctx'
import { weather } from '../weather/state'
import type { Engine } from '../engine'
export function EngineUpdateDust(this: Engine, dt: number): void {
  const p = this.dust.geometry.attributes.position as THREE.BufferAttribute
  const c = X.camera.position
  const water = waterAt(c.x, c.z)
  this.dust.visible = !mineSectionAt(c.x, c.y, c.z) && !(water && (c.y < water.level || water.kind !== 'river'))
  if (!this.dust.visible) return
  // Под крышей и за стеной ветер слабее, под открытым небом песок несёт по ходу бури.
  const gust = weather.exposure
  const wind = (X.atmo.storm * 6 + 0.6 + gust * 9) * dt * 1.2
  const driftX = wind * weather.dirX, driftZ = wind * weather.dirZ
  this.dust.position.set(0, 0, 0)
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) + driftX,
      y = p.getY(i) - 0.15 * dt,
      z = p.getZ(i) + driftZ + Math.sin(i + X.now * 0.3) * dt * 0.3
    if (x - c.x > 30) x -= 60
    if (x - c.x < -30) x += 60
    if (y - c.y > 15) y -= 30
    if (y - c.y < -15) y += 30
    if (z - c.z > 30) z -= 60
    if (z - c.z < -30) z += 60
    p.setXYZ(i, x, y, z)
  }
  p.needsUpdate = true
  const m = this.dust.material as THREE.PointsMaterial
  // Пылинки видны против света; ночью они белели бы на чёрном небе, как снег.
  const light = 0.12 + 0.88 * Math.max(0, 1 - X.atmo.night)
  m.color.setRGB(0.84, 0.8, 0.72).multiplyScalar(light)
  m.opacity = (0.3 + X.atmo.storm * 0.4) * (0.35 + 0.65 * light)
  m.size = 0.045 + X.atmo.storm * 0.06
}
