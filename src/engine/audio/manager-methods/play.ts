import * as THREE from 'three'
import { X } from '../../ctx'
import { airCutoff, soundDelay } from '../acoustics'
import type { AudioManager } from '../manager'
import { registerSpatialOutput, trackOneShot } from './voice-lifecycle'

export interface PlayOptions {
  /** Точка в мире; без неё звук идёт от самого игрока. */
  pos?: THREE.Vector3 | null
  gain?: number
  /** Разброс высоты: 0.05 — плюс-минус пять процентов. */
  spread?: number
  rate?: number
  /** Доля в отзвуке места. */
  wet?: number
  bus?: 'sfx' | 'amb'
  /** Метров, на которых звук слышен в полную силу: выстрел громче шага. */
  reach?: number
}

/** Играет просчитанный звук. `false` — он ещё не готов, вызывающий возьмёт простой вариант. */
export function AudioManagerPlay(this: AudioManager, key: string, { pos, gain = 1, spread = 0.05, rate = 1, wet = 1, bus = 'sfx', reach = 7 }: PlayOptions = {}): boolean {
  const buffer = this.bank?.pick(key)
  if (!buffer) return false
  const c = this.ctx, source = c.createBufferSource(), level = c.createGain(), out = bus === 'amb' ? this.amb : this.sfxBus
  source.buffer = buffer
  source.playbackRate.value = rate * (1 + (this.bank!.chance() * 2 - 1) * spread)
  level.gain.value = gain * (0.92 + this.bank!.chance() * 0.16)
  source.connect(level)
  if (!pos) {
    level.connect(out)
    if (wet > 0 && this.revSend) { const send = c.createGain(); send.gain.value = wet; level.connect(send); send.connect(this.revSend); trackOneShot(out, source, [level, send]) }
    else trackOneShot(out, source, [level])
    source.start(c.currentTime)
    return true
  }
  const meters = X.camera.position.distanceTo(pos), panner = c.createPanner(), air = c.createBiquadFilter()
  const blocked = meters > 1 && X.phys?.los && !X.phys.los(X.camera.position, pos)
  panner.panningModel = 'HRTF'
  panner.distanceModel = 'inverse'
  panner.refDistance = reach
  panner.rolloffFactor = 1.3
  panner.maxDistance = 600
  panner.positionX.value = pos.x
  panner.positionY.value = pos.y
  panner.positionZ.value = pos.z
  air.type = 'lowpass'
  air.frequency.value = Math.min(airCutoff(meters), blocked ? 700 : 20000)
  if (blocked) level.gain.value *= 0.7
  level.connect(air)
  air.connect(panner)
  panner.connect(out)
  const nodes: AudioNode[] = [air, panner]
  if (wet > 0 && this.revSend) {
    // Дальний звук приходит больше отражениями, чем напрямую.
    const send = c.createGain()
    send.gain.value = wet * Math.min(2.2, 0.8 + meters / 60)
    panner.connect(send)
    send.connect(this.revSend)
    nodes.push(send)
  }
  registerSpatialOutput(air, nodes)
  trackOneShot(air, source, [level])
  source.start(c.currentTime + soundDelay(meters))
  return true
}
