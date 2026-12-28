import type { SceneObject, SceneSound, ScoreMood, Vec3 } from '../scene/types'
import { SoundEmitter } from './emitter'
import { ScoreEngine } from './score'
import { pinkNoise, roomImpulse } from './space'

export interface AudioTargets { context: AudioContext; music: AudioNode; ambience: AudioNode }

/** Звуковая картина уровня: музыка, ветер, помещение и источники в мире. */
export class SceneMix {
  private readonly score: ScoreEngine
  private readonly emitters = new Map<string, SoundEmitter>()
  private readonly noise: AudioBuffer
  private readonly wind: { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode }
  private readonly room: GainNode
  private readonly convolver: ConvolverNode
  private readonly input: GainNode
  private time = 0

  constructor(private readonly targets: AudioTargets, private sound: SceneSound) {
    const c = targets.context
    this.noise = pinkNoise(c)
    this.input = c.createGain()
    this.input.connect(targets.ambience)
    this.convolver = c.createConvolver()
    this.convolver.buffer = roomImpulse(c, 1.8, 0.7, 11)
    this.room = c.createGain()
    this.input.connect(this.convolver).connect(this.room).connect(targets.ambience)
    this.wind = { source: c.createBufferSource(), filter: c.createBiquadFilter(), gain: c.createGain() }
    this.wind.source.buffer = this.noise; this.wind.source.loop = true
    this.wind.filter.type = 'lowpass'; this.wind.filter.frequency.value = 420
    this.wind.gain.gain.value = 0
    this.wind.source.connect(this.wind.filter).connect(this.wind.gain).connect(targets.ambience)
    this.wind.source.start()
    this.score = new ScoreEngine(c, targets.music)
    this.set(sound)
  }
  set(sound: SceneSound) { this.sound = sound; this.room.gain.setTargetAtTime(sound.room * 1.2, this.targets.context.currentTime, 0.3); this.score.play(sound.mood, sound.music) }
  mood(mood: ScoreMood) { this.set({ ...this.sound, mood }) }
  add(object: SceneObject, position: Vec3) {
    this.remove(object.id)
    const emitter = new SoundEmitter(this.targets.context, this.input, this.noise, object.sound!)
    emitter.move(position)
    this.emitters.set(object.id, emitter)
  }
  remove(id: string) { this.emitters.get(id)?.dispose(); this.emitters.delete(id) }
  move(id: string, position: Vec3) { this.emitters.get(id)?.move(position) }
  enable(id: string, on: boolean) { this.emitters.get(id)?.setEnabled(on) }
  update(dt: number, storm: number) {
    this.time += dt
    const t = this.targets.context.currentTime, gust = 0.55 + 0.45 * Math.sin(this.time * 0.17) * Math.sin(this.time * 0.071 + 1) + storm * 0.6
    this.wind.gain.gain.setTargetAtTime(this.sound.wind * 0.5 * Math.max(0.12, gust), t, 0.6)
    this.wind.filter.frequency.setTargetAtTime(260 + gust * 420, t, 0.8)
  }
  dispose() {
    this.score.dispose()
    for (const id of [...this.emitters.keys()]) this.remove(id)
    this.wind.source.stop(); this.wind.gain.disconnect(); this.input.disconnect(); this.room.disconnect()
  }
}
