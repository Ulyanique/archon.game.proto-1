import { RATE, seeded } from '../synth/dsp'
import { SPACES, type Space } from '../synth/space'
import { SOUND_RECIPES } from './recipes'
import type { SoundReply, SoundRequest } from './worker'
import { createSoundWorker } from './worker-factory'

export interface SoundSource { request(request: SoundRequest, done: (reply: SoundReply) => void): void; dispose(): void }

/** Рабочий поток считает звуки один за другим и отдаёт массивы без копирования. */
export function workerSource(): SoundSource | null {
  if (typeof Worker === 'undefined') return null
  let worker: Worker
  try { worker = createSoundWorker() } catch { return null }
  const waiting: ((reply: SoundReply) => void)[] = []
  worker.onmessage = ({ data }: MessageEvent<SoundReply>) => waiting.shift()?.(data)
  worker.onerror = (event) => { console.warn('[audio] просчёт звуков недоступен, играют простые варианты', event.message); worker.terminate() }
  return {
    request(request, done) { waiting.push(done); worker.postMessage(request) },
    dispose() { waiting.length = 0; worker.terminate() },
  }
}

/**
 * Готовые звуки игры. Пока звук не просчитан, `pick` возвращает null и вызывающий играет прежний
 * простой вариант: ни первая перестрелка, ни отказ рабочего потока не оставляют тишины.
 */
export class SoundBank {
  private readonly sounds = new Map<string, AudioBuffer[]>()
  private readonly spaces = new Map<Space, AudioBuffer>()
  private readonly last = new Map<string, number>()
  /** Свой генератор: выбор звука не должен сдвигать случайности игры. */
  private readonly random = seeded(4051)
  constructor(private readonly ctx: BaseAudioContext, private readonly source: SoundSource) {
    const store = (reply: SoundReply) => this.store(reply)
    for (const space of SPACES) source.request({ kind: 'space', space, rate: ctx.sampleRate }, store)
    // Сначала по одному исполнению каждого звука, затем остальные: полный набор слышен как можно раньше.
    for (let variant = 0; variant < 5; variant++) for (const [key, recipe] of SOUND_RECIPES) if (variant < recipe.variants) source.request({ kind: 'sound', key, variant }, store)
  }
  get size() { return this.sounds.size }
  private store(reply: SoundReply) {
    if (reply.kind === 'space') {
      const buffer = this.ctx.createBuffer(2, reply.left.length, reply.rate)
      buffer.copyToChannel(reply.left, 0); buffer.copyToChannel(reply.right, 1)
      this.spaces.set(reply.space, buffer)
      return
    }
    const buffer = this.ctx.createBuffer(1, reply.wave.length, RATE)
    buffer.copyToChannel(reply.wave, 0)
    this.sounds.set(reply.key, [...(this.sounds.get(reply.key) ?? []), buffer])
  }
  has(key: string) { return this.sounds.has(key) }
  space(space: Space) { return this.spaces.get(space) ?? null }
  chance() { return this.random() }
  /** Случайное исполнение, но не то же самое дважды подряд. */
  pick(key: string): AudioBuffer | null {
    const list = this.sounds.get(key)
    if (!list) return null
    const last = this.last.get(key) ?? -1
    let at = Math.floor(this.random() * list.length)
    if (at === last && list.length > 1) at = (at + 1) % list.length
    this.last.set(key, at)
    return list[at]!
  }
  dispose() { this.source.dispose(); this.sounds.clear(); this.spaces.clear() }
}
