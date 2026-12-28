import * as THREE from 'three'
import { X } from '../../ctx'
import type { Land } from '../../lands'
import type { AudioState } from '../levels'
import type { AudioManager } from '../manager'
import type { CallKind } from '../synth/nature'

interface Call { kind: CallKind; /** Вес днём и ночью. */ day: number; night: number; gain: number; high?: number }
/** Чем живёт каждый ландшафт: по этим звукам место узнаётся с закрытыми глазами. */
export const LAND_CALLS: Record<Land, readonly Call[]> = {
  steppe: [{ kind: 'raven', day: 1, night: 0.1, gain: 0.5, high: 14 }, { kind: 'howl', day: 0.05, night: 1, gain: 0.42 }, { kind: 'debris', day: 0.25, night: 0.25, gain: 0.3 }],
  mesa: [{ kind: 'rockfall', day: 1, night: 0.8, gain: 0.7, high: 16 }, { kind: 'raven', day: 0.6, night: 0, gain: 0.45, high: 24 }, { kind: 'howl', day: 0, night: 0.5, gain: 0.4 }],
  dunes: [{ kind: 'dunesong', day: 0.9, night: 0.5, gain: 0.55 }, { kind: 'debris', day: 0.2, night: 0.2, gain: 0.25 }],
  craters: [{ kind: 'groan', day: 1, night: 1, gain: 0.5 }, { kind: 'debris', day: 0.6, night: 0.6, gain: 0.35 }, { kind: 'rockfall', day: 0.4, night: 0.4, gain: 0.4 }],
  salt: [{ kind: 'saltping', day: 1, night: 0.7, gain: 0.42 }, { kind: 'groan', day: 0.35, night: 0.5, gain: 0.35 }],
  deadwood: [{ kind: 'creak', day: 1, night: 1, gain: 0.5, high: 4 }, { kind: 'snap', day: 0.7, night: 0.6, gain: 0.45 }, { kind: 'owl', day: 0, night: 1, gain: 0.5, high: 6 }, { kind: 'raven', day: 0.7, night: 0, gain: 0.45, high: 9 }],
}
/** Выбор звука места по доле `roll` от 0 до 1; null — сейчас здесь тихо. */
export function pickCall(land: Land, night: number, roll: number): Call | null {
  const list = LAND_CALLS[land], weight = (call: Call) => call.day * (1 - night) + call.night * night
  let left = roll * list.reduce((sum, call) => sum + weight(call), 0)
  for (const call of list) { left -= weight(call); if (left < 0) return call }
  return null
}

const at = new THREE.Vector3()
/** Редкие звуки приходят с настоящей стороны и с настоящего расстояния. */
export function updateCalls(this: AudioManager, dt: number, st: AudioState) {
  if (!this.bank || !st.land || st.indoor || st.combat || st.zone === 'settlement' || (st.storm ?? 0) > 0.55 || st.space === 'tunnel') return
  this.callT -= dt
  if (this.callT > 0) return
  const { bank } = this
  this.callT = 11 + bank.chance() * 24
  const call = pickCall(st.land, st.night, bank.chance())
  if (!call) return
  const turn = bank.chance() * Math.PI * 2, far = 26 + bank.chance() * 60
  at.copy(X.camera.position).add(new THREE.Vector3(Math.cos(turn) * far, (call.high ?? 0) * (0.5 + bank.chance()), Math.sin(turn) * far))
  this.play(`call:${call.kind}`, { pos: at, gain: call.gain, spread: 0.08, bus: 'amb', reach: 26, wet: 1.3 })
}
