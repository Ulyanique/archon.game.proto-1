/**
 * Подлодка в мире. Включена по умолчанию; выключить: `?submarine=0` или `archon.submarine` = '0'.
 * Сохранение игры пока не подключено: подлодка появляется у гавани при каждом запуске.
 *
 * Клавиши на борту: W/S — ход, A/D — руль, Q/F — рули глубины, Space — набор балласта (погружение),
 * Ctrl — продувка (всплытие), E — выход у причала (только на малом ходу).
 */
import * as THREE from 'three'
import { X } from '../../ctx'
import { Input, down } from '../../player/input'
import { uiBlocked } from '../../player/movement/gates'
import { releaseHeld } from '../../player/grabbing'
import { SEA_LEVEL } from '../../geography/region'
import { waterSurfaceAt } from '../../water/column'
import { G, useGame } from '../../../game/store'
import { vehicleEgressClear } from '../egress'
import { placeVehicleCamera } from '../camera'
import { Submarine, initialSubmarineSave } from './entity'
import { SUB, subBerth } from './config'
import { submarineModel } from './model'
import { formatSubmarineHud } from './hud'

export const SUBMARINE_FLAG = 'submarine'
export const SUBMARINE_STORAGE_KEY = 'archon.submarine'
const SEAT: [number, number, number] = [0, 0.6, -1.2]

/** Подлодка включена по умолчанию; выключается явно: `?submarine=0` или `archon.submarine` = '0'. */
export function submarineEnabled(search: string, stored: string | null): boolean {
  const flag = new URLSearchParams(search).get(SUBMARINE_FLAG)
  if (flag === '0' || stored === '0') return false
  return true
}

let sub: Submarine | null = null
let model: ReturnType<typeof submarineModel> | null = null
let occupied = false
let suspended = false
let enabled = false

/** Уровень воды для корпуса: за пределами воды — очень низко, сила Архимеда нулевая. */
const levelAt = (x: number, z: number) => {
  const w = waterSurfaceAt(x, z)
  return w ? w.level : -1e6
}

/** Включает подлодку, если стоит флаг. Вызывается при инициализации мира. */
export function startSubmarine(search: string, stored: string | null) {
  enabled = submarineEnabled(search, stored)
  if (!enabled) return
  ensureSub()
}

export function clearSubmarine() {
  X.world?.cancelPhysicsPreparation(SUB.id)
  if (occupied && X.player) X.player.col.setEnabled(true)
  occupied = false
  sub?.dispose()
  sub = null
  model?.dispose()
  model = null
  X.interactables = X.interactables.filter((i) => i.id !== SUB.id)
}

function ensureSub() {
  if (sub || !X.player || !X.world || !X.phys) return
  const s = initialSubmarineSave()
  if (!X.world.preparePhysics(SUB.id, s.pos[0], s.pos[2], 2)) return
  sub = new Submarine(X.phys, s, levelAt)
  model = submarineModel()
  X.scene.add(model.group)
  X.interactables.push({
    id: SUB.id,
    kind: 'vehicle',
    // Точка входа — люк на верхней образующей корпуса: с причала (≈2 м над водой) достаётся с радиусом 2.5 м.
    radius: 2.5,
    pos: () => new THREE.Vector3(subBerth().x, subBerth().y + SUB.radius, subBerth().z),
    prompt: () => (occupied ? null : 'Сесть в подлодку'),
    act: () => enterSub(),
  })
}

export const isSubmarineRide = () => occupied
export const currentSubmarine = () => sub

export function enterSub() {
  if (!sub || occupied || X.player.dead) return false
  if (X.player.held) releaseHeld(false)
  occupied = true
  X.player.col.setEnabled(false)
  X.player.swimming = false
  G().note('Подлодка: W/S ход, A/D руль, Q/F рули, Space погружение, Ctrl продувка, E выход.', 'good')
  return true
}

/** Выход: только на малом ходу, в воду у борта. Иначе — подсказка. */
export function exitSub() {
  if (!sub || !occupied) return false
  const v = sub.physics.body.linvel()
  if (Math.hypot(v.x, v.y, v.z) > 1.0) {
    G().note('Остановите подлодку перед выходом', 'warn')
    return true
  }
  // Сход в воду у борта, со стороны берега (−X от текущего положения корпуса); дальше игрок плывёт сам.
  const hull = sub.physics.body.translation()
  const target = new THREE.Vector3(hull.x - 2.2, SEA_LEVEL + 1.0, hull.z)
  if (!vehicleEgressClear(sub.physics.body, sub.localSeat(SEAT), target)) {
    G().note('Место схода занято', 'warn')
    return true
  }
  occupied = false
  X.player.col.setEnabled(true)
  X.player.pos.copy(target)
  X.player.prev.copy(target)
  X.player.vel.set(0, 0, 0)
  X.player.body.setTranslation(target, true)
  X.player.body.setNextKinematicTranslation(target)
  X.player.grounded = false
  X.player.swimming = true
  X.player.invuln = 1
  useGame.setState({ hudMsg: null })
  return true
}

/** Ввод на кадр: клавиши, только когда игрок на борту и нет открытого меню. */
export function stepSubmarine(dt: number) {
  if (!enabled) return
  ensureSub()
  if (!sub) return
  const v = sub.physics.body.linvel()
  X.world.preparePhysics(SUB.id, sub.physics.body.translation().x, sub.physics.body.translation().z, 2)
  const ready = X.world.physicsCoverageReady(sub.physics.body.translation().x, sub.physics.body.translation().z, 6, v.x * dt, v.z * dt)
  if (suspended !== !ready) {
    suspended = !ready
    sub.physics.body.setEnabled(ready)
  }
  if (!ready) return
  const on = occupied && !uiBlocked() && !X.player.dead
  const pad = Input.pad
  const fill = on && (down('jump') || Input.keys.has('Space')) ? 1 : 0
  const blow = on && Input.keys.has('ControlLeft') ? -1 : 0
  sub.control(
    {
      throttle: on ? Number(down('forward')) - Number(down('back')) - pad.mz : 0,
      steer: on ? Number(down('right')) - Number(down('left')) + pad.mx : 0,
      planes: on ? Number(Input.keys.has('KeyF')) - Number(Input.keys.has('KeyQ')) : 0,
      ballast: (fill || blow) as -1 | 0 | 1,
    },
    dt,
  )
  sub.step()
  if (occupied) placeSeatedPlayer()
}

function placeSeatedPlayer() {
  if (!sub) return
  const p = X.player
  const seat = sub.localSeat(SEAT)
  p.pos.copy(seat).add(new THREE.Vector3(0, -0.7, 0))
  p.body.setTranslation(p.pos, false)
  p.body.setNextKinematicTranslation(p.pos)
  p.vel.copy(sub.physics.body.linvel())
  p.grounded = false
  p.swimming = false
  p.aiming = p.moving = false
}

/** Перерисовка модели между шагами физики. */
export function renderSubmarine(alpha: number) {
  if (!sub || !model) return
  const { group } = model
  sub.renderPose(group, alpha)
}

export function submarineCamera(cam: THREE.PerspectiveCamera, alpha: number) {
  if (!sub || !occupied) return
  placeVehicleCamera(sub.cameraRig(), cam, alpha, { seat: SEAT, chase: 14, anchor: 2 })
}

export function submarineHud() {
  if (!sub || !occupied) return null
  const p = sub.physics.body.translation()
  const v = sub.physics.body.linvel()
  const level = levelAt(p.x, p.z)
  return formatSubmarineHud({
    depth: level - p.y,
    ballast: sub.ballast,
    speed: Math.hypot(v.x, v.y, v.z),
    planes: sub.physics.ctrl.planes,
  })
}
