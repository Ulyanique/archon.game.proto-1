import { AudioManagerVehicleEngine } from './manager-methods/vehicle-engine'
import type { EngineSound, EngineVoice } from './vehicle-engine'
import type { StormRoar } from './ambience/storm-roar'
import { AudioManagerExplosion } from './manager-methods/explosion'
import { AudioManagerFootstep } from './manager-methods/footstep'
import { AudioManagerImpact } from './manager-methods/impact'
import { AudioManagerInit } from './manager-methods/init'
import { AudioManagerNoise } from './manager-methods/noise'
import { AudioManagerOut } from './manager-methods/out'
import { AudioManagerPlay } from './manager-methods/play'
import { AudioManagerFlyby } from './manager-methods/flyby'
import type { Beds } from './ambience/beds'
import type { SoundBank } from './bank/bank'
import type { Space } from './synth/space'
import type { ImpactKind, StepGround } from './synth/contact'
import { AudioManagerSchedule } from './manager-methods/schedule'
import { AudioManagerSetVolumes } from './manager-methods/set-volumes'
import { AudioManagerSfx } from './manager-methods/sfx'
import { AudioManagerShot } from './manager-methods/shot'
import { AudioManagerSuspend } from './manager-methods/suspend'
import { AudioManagerTitleAmbient } from './manager-methods/title-ambient'
import { AudioManagerTone } from './manager-methods/tone'
import { AudioManagerUpdate } from './manager-methods/update'
import * as THREE from 'three'
import type { Settings } from '../../game/store'
import { type FootstepGait } from '../surfaces'
import { type AudioState } from './levels'
import { AudioCueGate } from './voice-gate'

export class AudioManager {
  ctx!: AudioContext
  ready = false
  /** @internal Single lazily allocated transport voice. */
  engineVoice?: EngineVoice
  /** @internal Рёв бури: один голос, пока она слышна. */
  stormRoar?: StormRoar
  master!: GainNode
  music!: GainNode
  sfxBus!: GainNode
  amb!: GainNode
  voice!: GainNode
  reverb!: ConvolverNode
  revSend!: GainNode
  noiseBuf!: AudioBuffer
  /** @internal Просчитанные звуки; их нет, пока рабочий поток не запущен. */
  bank?: SoundBank
  /** @internal Чей отзвук включён и когда его можно сменить. */
  readonly space: { current: Space | null; at: number | null } = { current: null, at: null }
  /** @internal Петли места. */
  readonly beds: Beds = {}
  /** Секунд до следующего редкого звука местности. */
  callT = 6
  g: Record<string, GainNode> = {}
  /** @internal Prevents dense combat cues from allocating unbounded one-shot voices. */
  readonly cueGate = new AudioCueGate(48)
  step16 = 0
  nextT = 0
  timer: any = 0
  state: AudioState = { threat: 0, combat: false, night: 0, rad: 0, indoor: false, zone: 'wild', hp: 1, moving: false }
  windFilter!: BiquadFilterNode
  voicesFilter!: BiquadFilterNode
  /** таймер случайных «бытовых» звуков поселения */
  villageT = 6
  /** Таймер тихих комнатных событий спальни/санузла. */
  homeSoundT = 5
  homeSoundRoom?: 'bedroom' | 'bathroom'
  /** Interval for overlapping filtered-noise bursts while the home shower runs. */
  showerSoundT = 0
  vol = { master: 0.8, music: 0.7, sfx: 0.8, amb: 0.7, voice: 0.8 }
  geigerT = 0
  /** Timer between soft outdoor wind gusts. */
  stormGustT = 3
  /** @internal Типизированный доступ синтезаторов без раскрытия private-методов. */
  readonly synthesis = {
    noise: (...args: Parameters<typeof AudioManagerNoise>) => this.noise(...args),
    tone: (...args: Parameters<typeof AudioManagerTone>) => this.tone(...args),
    out: (...args: Parameters<typeof AudioManagerOut>) => this.out(...args),
    schedule: () => this.schedule(),
  }
  private noise(...args: Parameters<typeof AudioManagerNoise>) {
    return AudioManagerNoise.call(this, ...args)
  }
  private tone(...args: Parameters<typeof AudioManagerTone>) {
    return AudioManagerTone.call(this, ...args)
  }
  private out(...args: Parameters<typeof AudioManagerOut>) {
    return AudioManagerOut.call(this, ...args)
  }
  private schedule() {
    return AudioManagerSchedule.call(this)
  }

  init() {
    return AudioManagerInit.call(this)
  }
  /**
   * Атмосфера титульного экрана: только ветер и низкий гул, без музыки боя.
   * Вызывается из меню; при входе в игру гаснет через update() с реальным стейтом.
   */
  titleAmbient(on: boolean) {
    return AudioManagerTitleAmbient.call(this, on)
  }

  setVolumes(s: Settings) {
    return AudioManagerSetVolumes.call(this, s)
  }
  suspend(v: boolean) {
    return AudioManagerSuspend.call(this, v)
  }

  vehicleEngine(sound: EngineSound | null, immediate = false) {
    return AudioManagerVehicleEngine.call(this, sound, immediate)
  }

  // ───── эффекты ─────

  shot(type: string, pos?: THREE.Vector3 | null) {
    return AudioManagerShot.call(this, type, pos)
  }
  impact(pos: THREE.Vector3, kind: ImpactKind) {
    return AudioManagerImpact.call(this, pos, kind)
  }
  explosion(pos: THREE.Vector3) {
    return AudioManagerExplosion.call(this, pos)
  }
  footstep(surface: StepGround, gait: FootstepGait = 'walk') {
    return AudioManagerFootstep.call(this, surface, gait)
  }
  play(...args: Parameters<typeof AudioManagerPlay>) {
    return AudioManagerPlay.call(this, ...args)
  }
  /** Пуля прошла рядом с ухом. */
  flyby(pos: THREE.Vector3) {
    return AudioManagerFlyby.call(this, pos)
  }
  sfx(name: string) {
    return AudioManagerSfx.call(this, name)
  }

  // ───── динамическая музыка и окружение ─────

  update(dt: number, st: AudioState) {
    return AudioManagerUpdate.call(this, dt, st)
  }
}

export const audio = new AudioManager()
