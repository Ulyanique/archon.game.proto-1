/**
 * Вертолёт в мире. Включён по умолчанию; выключить: `?helicopter=0` или `archon.helicopter` = '0'.
 * Стартует на вертолётной площадке у Приёмной-9, сохранения пока нет: каждый запуск — на площадке.
 *
 * Клавиши на борту: W/S — тангаж (циклический шаг вперёд/назад), A/D — крен, Q/F — педали,
 * Space — коллектив вверх, Ctrl — вниз, E — выход (только на земле и без движения).
 */
import * as THREE from 'three'
import { X } from '../../ctx'
import { Input, down } from '../../player/input'
import { uiBlocked } from '../../player/movement/gates'
import { releaseHeld } from '../../player/grabbing'
import { G, useGame } from '../../../game/store'
import { placeVehicleCamera } from '../camera'
import { Helicopter } from './entity'
import { HELIPAD, HELI } from './config'
import { helicopterModel } from './model'
import { formatHelicopterHud } from './hud'
import { heightAt } from '../../terrain/height'

export const HELICOPTER_FLAG = 'helicopter'
export const HELICOPTER_STORAGE_KEY = 'archon.helicopter'
const SEAT: [number, number, number] = [0, 0.4, -0.6]
const COLLECTIVE_RATE = 0.5 // доля в секунду: скорость рукоятки шага

let heli: Helicopter | null = null
let model: ReturnType<typeof helicopterModel> | null = null
let occupied = false
let suspended = false
let enabled = false
let collective = 0

/** Вертолёт включён по умолчанию; выключается явно: `?helicopter=0` или `archon.helicopter` = '0'. */
export function helicopterEnabled(search: string, stored: string | null): boolean {
  const flag = new URLSearchParams(search).get(HELICOPTER_FLAG)
  if (flag === '0' || stored === '0') return false
  return true
}

export function startHelicopter(search: string, stored: string | null) {
  enabled = helicopterEnabled(search, stored)
  if (!enabled) return
  ensureHeli()
}

export function clearHelicopter() {
  X.world?.cancelPhysicsPreparation(HELI.id)
  if (occupied && X.player) X.player.col.setEnabled(true)
  occupied = false
  heli?.dispose()
  heli = null
  model?.dispose()
  model = null
  collective = 0
  X.interactables = X.interactables.filter((i) => i.id !== HELI.id)
}

function ensureHeli() {
  if (heli || !X.player || !X.world || !X.phys) return
  const x = HELIPAD.x, z = HELIPAD.z
  if (!X.world.preparePhysics(HELI.id, x, z, 2)) return
  heli = new Helicopter(X.phys)
  model = helicopterModel()
  X.scene.add(model.group)
  X.interactables.push({
    id: HELI.id,
    kind: 'vehicle',
    radius: 3,
    // Точка у борта кабины, за пределами коллайдера корпуса (полуширина 1.3 м): луч от игрока не упирается в вертолёт.
    pos: () => {
      if (!heli) return new THREE.Vector3(HELIPAD.x + 2, heightAt(HELIPAD.x, HELIPAD.z) + 1.8, HELIPAD.z)
      const t = heli.physics.body.translation()
      return new THREE.Vector3(t.x + 2, t.y + 0.6, t.z)
    },
    prompt: () => (occupied ? null : 'Сесть в вертолёт'),
    act: () => enterHeli(),
  })
}

export const isHelicopterRide = () => occupied
export const currentHelicopter = () => heli

export function enterHeli() {
  if (!heli || occupied || X.player.dead) return false
  if (X.player.held) releaseHeld(false)
  occupied = true
  X.player.col.setEnabled(false)
  X.player.swimming = false
  G().note('Вертолёт: W/S тангаж, A/D крен, Q/F педали, Space — шаг вверх, Ctrl — вниз, E выход.', 'good')
  return true
}

/** Выход: только на земле и без движения. Иначе — подсказка. */
export function exitHeli() {
  if (!heli || !occupied) return false
  const v = heli.physics.body.linvel()
  const t = heli.physics.body.translation()
  const ground = heightAt(t.x, t.z)
  if (t.y - HELI.half[1] - ground > 0.4 || Math.hypot(v.x, v.y, v.z) > 0.5) {
    G().note('Посадите вертолёт на землю и остановите винт', 'warn')
    return true
  }
  // Выход у левого полоза, на земле.
  const target = new THREE.Vector3(t.x - 2.5, ground + 0.2, t.z)
  occupied = false
  X.player.col.setEnabled(true)
  X.player.pos.copy(target)
  X.player.prev.copy(target)
  X.player.vel.set(0, 0, 0)
  X.player.body.setTranslation(target, true)
  X.player.body.setNextKinematicTranslation(target)
  X.player.grounded = true
  useGame.setState({ hudMsg: null })
  return true
}

/** Ввод на кадр: клавиши, только когда игрок в кабине и нет открытого меню. */
export function stepHelicopter(dt: number) {
  if (!enabled) return
  ensureHeli()
  if (!heli) return
  const v = heli.physics.body.linvel()
  const t = heli.physics.body.translation()
  X.world.preparePhysics(HELI.id, t.x, t.z, 2)
  const ready = X.world.physicsCoverageReady(t.x, t.z, 8, v.x * dt, v.z * dt)
  if (suspended !== !ready) {
    suspended = !ready
    heli.physics.body.setEnabled(ready)
  }
  if (!ready) return
  const on = occupied && !uiBlocked() && !X.player.dead
  const pad = Input.pad
  const up = on && (Input.keys.has('Space') || down('jump')) ? 1 : 0
  const dn = on && Input.keys.has('ControlLeft') ? 1 : 0
  collective = Math.max(0, Math.min(1, collective + (up - dn) * COLLECTIVE_RATE * dt))
  const c = heli.controls
  c.collective = collective
  c.cyclicPitch = on ? Number(down('forward')) - Number(down('back')) - pad.mz : 0
  c.cyclicRoll = on ? Number(down('right')) - Number(down('left')) + pad.mx : 0
  c.pedal = on ? Number(Input.keys.has('KeyF')) - Number(Input.keys.has('KeyQ')) : 0
  heli.step()
  model?.spin(collective, dt)
  if (occupied) placeSeatedPlayer()
}

function placeSeatedPlayer() {
  if (!heli) return
  const p = X.player
  const seat = heli.localSeat(SEAT)
  p.pos.copy(seat).add(new THREE.Vector3(0, -0.7, 0))
  p.body.setTranslation(p.pos, false)
  p.body.setNextKinematicTranslation(p.pos)
  p.vel.copy(heli.physics.body.linvel())
  p.grounded = false
  p.swimming = false
  p.aiming = p.moving = false
}

/** Перерисовка модели между шагами физики. */
export function renderHelicopter(alpha: number) {
  if (!heli || !model) return
  heli.renderPose(model.group, alpha)
}

export function helicopterCamera(cam: THREE.PerspectiveCamera, alpha: number) {
  if (!heli || !occupied) return
  placeVehicleCamera(heli.cameraRig(), cam, alpha, { seat: SEAT, chase: 16, anchor: 2 })
}

export function helicopterHud() {
  if (!heli || !occupied) return null
  const t = heli.physics.body.translation()
  const v = heli.physics.body.linvel()
  return formatHelicopterHud({
    // Высота нижней точки корпуса (полозьев) над землёй: на земле ≈ 0.1 м.
    altitude: t.y - HELI.half[1] - heightAt(t.x, t.z),
    speed: Math.hypot(v.x, v.y, v.z),
    collective,
    vertical: v.y,
  })
}
