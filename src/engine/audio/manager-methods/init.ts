import type { AudioManager } from '../manager'
export function AudioManagerInit(this: AudioManager): void {
  if (this.ready) {
    if (this.ctx.state === 'suspended') this.ctx.resume()
    return
  }
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    this.ctx = new AC()
  } catch {
    return
  }
  const c = this.ctx
  const mk = (v = 1) => {
    const g = c.createGain()
    g.gain.value = v
    return g
  }
  this.master = mk(0.8)
  this.music = mk(0.7)
  this.sfxBus = mk(0.8)
  this.amb = mk(0.7)
  this.voice = mk(0.8)
  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 6
  this.music.connect(this.master)
  this.sfxBus.connect(this.master)
  this.amb.connect(this.master)
  this.voice.connect(this.master)
  this.master.connect(comp)
  comp.connect(c.destination)
  // шум
  const len = c.sampleRate * 2
  this.noiseBuf = c.createBuffer(1, len, c.sampleRate)
  const d = this.noiseBuf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  // реверб
  const rl = c.sampleRate * 2.4
  const ir = c.createBuffer(2, rl, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const dd = ir.getChannelData(ch)
    for (let i = 0; i < rl; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.6)
  }
  this.reverb = c.createConvolver()
  this.reverb.buffer = ir
  this.revSend = mk(0.5)
  this.revSend.connect(this.reverb)
  this.reverb.connect(this.sfxBus)
  // постоянные слои
  const layer = (name: string, freqs: number[], type: OscillatorType, lp: number, detune = 0) => {
    const g = mk(0)
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = lp
    f.connect(g)
    g.connect(this.music)
    freqs.forEach((fr, i) => {
      const o = c.createOscillator()
      o.type = type
      o.frequency.value = fr
      o.detune.value = detune * (i % 2 ? 1 : -1)
      o.connect(f)
      o.start()
    })
    this.g[name] = g
  }
  layer('drone', [41.2, 41.5, 82.4], 'sawtooth', 160, 6)
  layer('pad', [164.8, 196, 246.9, 123.5], 'triangle', 700, 4)
  layer('arch', [55, 58.3, 110.7, 2200], 'sawtooth', 900, 12)
  layer('sub', [36, 36.3], 'sine', 120)
  const wg = mk(0)
  const wn = c.createBufferSource()
  wn.buffer = this.noiseBuf
  wn.loop = true
  this.windFilter = c.createBiquadFilter()
  this.windFilter.type = 'bandpass'
  this.windFilter.frequency.value = 420
  this.windFilter.Q.value = 0.5
  wn.connect(this.windFilter)
  this.windFilter.connect(wg)
  wg.connect(this.amb)
  wn.start()
  this.g.wind = wg
  const hg = mk(0)
  const ho = c.createOscillator()
  ho.frequency.value = 50
  const ho2 = c.createOscillator()
  ho2.type = 'square'
  ho2.frequency.value = 100.3
  const hf = c.createBiquadFilter()
  hf.type = 'lowpass'
  hf.frequency.value = 240
  ho.connect(hf)
  ho2.connect(hf)
  hf.connect(hg)
  hg.connect(this.amb)
  ho.start()
  ho2.start()
  this.g.hum = hg
  // ── «живое поселение»: тихий говор, удары молота, скрип металла ──
  // Гул голосов — отфильтрованный шум с медленной модуляцией: узнаваемый «гомон толпы» без сэмплов.
  const vg = mk(0)
  const vn = c.createBufferSource()
  vn.buffer = this.noiseBuf
  vn.loop = true
  const vf = c.createBiquadFilter()
  vf.type = 'bandpass'
  vf.frequency.value = 620
  vf.Q.value = 1.1
  const vf2 = c.createBiquadFilter()
  vf2.type = 'lowpass'
  vf2.frequency.value = 1400
  vn.connect(vf)
  vf.connect(vf2)
  vf2.connect(vg)
  vg.connect(this.amb)
  vn.start()
  this.g.voices = vg
  this.voicesFilter = vf
  // металл: узкий резонанс на высокой частоте, «звон кузни» просыпается случайно
  const mg = mk(0)
  const mn = c.createBufferSource()
  mn.buffer = this.noiseBuf
  mn.loop = true
  const mf = c.createBiquadFilter()
  mf.type = 'bandpass'
  mf.frequency.value = 2400
  mf.Q.value = 8
  mn.connect(mf)
  mf.connect(mg)
  mg.connect(this.amb)
  mn.start()
  this.g.metal = mg
  this.ready = true
  this.timer = setInterval(() => this.synthesis.schedule(), 100)
  this.nextT = c.currentTime + 0.2
}
