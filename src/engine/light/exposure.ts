import * as THREE from 'three'
import { X } from '../ctx'
import { heightAt } from '../terrain'
import { playerLight, useLight, visibilityOf } from './state'

const chest = new THREE.Vector3(), toward = new THREE.Vector3()
const solid = (collider: { handle: number }) => { const kind = X.phys.owners.get(collider.handle)?.kind; return kind === 'static' || kind === 'terrain' }

/** Сколько света лампа отдаёт точке: та же формула затухания, что у видеокарты. */
export function lampGain(intensity: number, reach: number, distance: number) {
  if (intensity <= 0.02 || (reach > 0 && distance >= reach)) return 0
  const window = reach > 0 ? (1 - (distance / reach) ** 4) ** 2 : 1
  return (intensity * window) / (1 + distance * distance)
}
/** Свет без ламп: небо, луна, полумрак под крышей. */
export const skyLight = (night: number, roof: boolean, buried: boolean) => (buried ? 0.05 : roof ? 0.12 + 0.33 * (1 - night) : 0.12 + 0.88 * (1 - night))

let wait = 0
/** Считает по лампам, которые действительно светят в кадре: игрок и противники видят одно и то же. */
export function updatePlayerLight(dt: number, lamps: readonly THREE.PointLight[], indoor: () => boolean) {
  // Пока мир не собран, судить о свете не по чему: действует общее правило ночи.
  if (!X.atmo) return
  wait -= dt
  if (wait > 0) return
  wait = 0.25
  const P = X.player
  chest.set(P.pos.x, P.pos.y + (P.crouch ? 0 : 0.4), P.pos.z)
  const buried = heightAt(chest.x, chest.z) > chest.y + 4, sky = skyLight(X.atmo.night, buried || indoor(), buried)
  let sum = 0, checks = 3
  const near = lamps.filter((lamp) => lamp.visible).map((lamp) => { const distance = lamp.position.distanceTo(chest); return { lamp, distance, gain: lampGain(lamp.intensity, lamp.distance, distance) } }).filter((item) => item.gain > 0.03).sort((a, b) => b.gain - a.gain)
  for (const { lamp, distance, gain } of near) {
    // За стеной лампа не выдаёт. Корпус самой лампы преградой не считаем.
    const hidden = checks-- > 0 && distance > 1.2 && X.phys.raycast(chest, toward.copy(lamp.position).sub(chest).normalize(), distance - 0.6, P.body, solid)
    sum += hidden ? gain * 0.12 : gain
  }
  const level = Math.min(1, sky + (1 - sky) * (1 - Math.exp(-sum * 1.1)))
  playerLight.level = playerLight.level === null ? level : playerLight.level + (level - playerLight.level) * 0.6
  playerLight.dark = sky < 0.45
  const shown = { visibility: visibilityOf(playerLight.level), crouch: P.crouch }, before = useLight.getState()
  if (shown.visibility !== before.visibility || shown.crouch !== before.crouch) useLight.setState(shown)
}
