// Процедурное аудио на Web Audio API: пространственные эффекты, окклюзия, реверберация, динамическая тёмная электроника
import * as THREE from 'three'
import { X } from './ctx'
import type { Settings } from '../game/store'
import { footstepLayers, type FootstepSurface, type FootstepGait } from './surfaces'

export interface AudioState { threat: number; combat: boolean; night: number; rad: number; indoor: boolean; zone: 'wild' | 'settlement' | 'archon'; hp: number; moving: boolean }

/** Громкости слоёв окружения. Вынесено из класса, чтобы покрывать тестами без WebAudio. */
export function ambienceLevels(st: AudioState): { drone: number; pad: number; arch: number; sub: number; wind: number; hum: number; voices: number; metal: number } {
  const inSet = st.zone === 'settlement', inArch = st.zone === 'archon'
  const crowd = inSet && !st.indoor ? (st.night > 0.5 ? 0.012 : 0.045) * (st.combat ? 0.3 : 1) : 0
  return {
    drone: st.combat ? 0.22 : 0.035 + st.threat * 0.1 + (inArch ? 0.05 : 0),
    pad: inSet && !st.combat ? 0.07 * (1 - st.night * 0.4) : 0,
    arch: inArch ? 0.05 + st.threat * 0.05 : 0,
    sub: Math.max(st.threat * 0.5, st.combat ? 0.5 : 0, st.hp < 0.3 ? 0.35 : 0),
    wind: st.indoor ? 0.01 : (0.07 + st.night * 0.03 + st.rad * 0.04),
    hum: st.indoor ? 0.05 : inSet ? 0.012 : 0.004,
    voices: crowd,
    metal: inSet && !st.combat ? 0.012 : 0,
  }
}

class AudioManager {
  ctx!: AudioContext
  ready = false
  master!: GainNode; music!: GainNode; sfxBus!: GainNode; amb!: GainNode; voice!: GainNode
  reverb!: ConvolverNode; revSend!: GainNode
  noiseBuf!: AudioBuffer
  g: Record<string, GainNode> = {}
  step16 = 0; nextT = 0; timer: any = 0
  state: AudioState = { threat: 0, combat: false, night: 0, rad: 0, indoor: false, zone: 'wild', hp: 1, moving: false }
  windFilter!: BiquadFilterNode; voicesFilter!: BiquadFilterNode
  /** таймер случайных «бытовых» звуков поселения */
  villageT = 6
  vol = { master: 0.8, music: 0.7, sfx: 0.8, amb: 0.7, voice: 0.8 }
  geigerT = 0

  init() {
    if (this.ready) { if (this.ctx.state === 'suspended') this.ctx.resume(); return }
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext
      this.ctx = new AC()
    } catch { return }
    const c = this.ctx
    const mk = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g }
    this.master = mk(0.8); this.music = mk(0.7); this.sfxBus = mk(0.8); this.amb = mk(0.7); this.voice = mk(0.8)
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6
    this.music.connect(this.master); this.sfxBus.connect(this.master); this.amb.connect(this.master); this.voice.connect(this.master)
    this.master.connect(comp); comp.connect(c.destination)
    // шум
    const len = c.sampleRate * 2; this.noiseBuf = c.createBuffer(1, len, c.sampleRate)
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    // реверб
    const rl = c.sampleRate * 2.4; const ir = c.createBuffer(2, rl, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) { const dd = ir.getChannelData(ch); for (let i = 0; i < rl; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.6) }
    this.reverb = c.createConvolver(); this.reverb.buffer = ir; this.revSend = mk(0.5); this.revSend.connect(this.reverb); this.reverb.connect(this.sfxBus)
    // постоянные слои
    const layer = (name: string, freqs: number[], type: OscillatorType, lp: number, detune = 0) => {
      const g = mk(0); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.connect(g); g.connect(this.music)
      freqs.forEach((fr, i) => { const o = c.createOscillator(); o.type = type; o.frequency.value = fr; o.detune.value = detune * (i % 2 ? 1 : -1); o.connect(f); o.start() })
      this.g[name] = g
    }
    layer('drone', [41.2, 41.5, 82.4], 'sawtooth', 160, 6)
    layer('pad', [164.8, 196, 246.9, 123.5], 'triangle', 700, 4)
    layer('arch', [55, 58.3, 110.7, 2200], 'sawtooth', 900, 12)
    layer('sub', [36, 36.3], 'sine', 120)
    const wg = mk(0); const wn = c.createBufferSource(); wn.buffer = this.noiseBuf; wn.loop = true
    this.windFilter = c.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 420; this.windFilter.Q.value = 0.5
    wn.connect(this.windFilter); this.windFilter.connect(wg); wg.connect(this.amb); wn.start(); this.g.wind = wg
    const hg = mk(0); const ho = c.createOscillator(); ho.frequency.value = 50; const ho2 = c.createOscillator(); ho2.type = 'square'; ho2.frequency.value = 100.3
    const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 240; ho.connect(hf); ho2.connect(hf); hf.connect(hg); hg.connect(this.amb); ho.start(); ho2.start(); this.g.hum = hg
    // ── «живое поселение»: тихий говор, удары молота, скрип металла ──
    // Гул голосов — отфильтрованный шум с медленной модуляцией: узнаваемый «гомон толпы» без сэмплов.
    const vg = mk(0); const vn = c.createBufferSource(); vn.buffer = this.noiseBuf; vn.loop = true
    const vf = c.createBiquadFilter(); vf.type = 'bandpass'; vf.frequency.value = 620; vf.Q.value = 1.1
    const vf2 = c.createBiquadFilter(); vf2.type = 'lowpass'; vf2.frequency.value = 1400
    vn.connect(vf); vf.connect(vf2); vf2.connect(vg); vg.connect(this.amb); vn.start(); this.g.voices = vg
    this.voicesFilter = vf
    // металл: узкий резонанс на высокой частоте, «звон кузни» просыпается случайно
    const mg = mk(0); const mn = c.createBufferSource(); mn.buffer = this.noiseBuf; mn.loop = true
    const mf = c.createBiquadFilter(); mf.type = 'bandpass'; mf.frequency.value = 2400; mf.Q.value = 8
    mn.connect(mf); mf.connect(mg); mg.connect(this.amb); mn.start(); this.g.metal = mg
    this.ready = true
    this.timer = setInterval(() => this.schedule(), 100)
    this.nextT = c.currentTime + 0.2
  }
  /**
   * Атмосфера титульного экрана: только ветер и низкий гул, без музыки боя.
   * Вызывается из меню; при входе в игру гаснет через update() с реальным стейтом.
   */
  titleAmbient(on: boolean) {
    if (!this.ready) return
    const T = this.ctx.currentTime
    const set = (n: string, v: number, tc = 2) => this.g[n]?.gain.setTargetAtTime(v, T, tc)
    if (on) {
      set('wind', 0.1); set('hum', 0.02); set('drone', 0.05); set('pad', 0.03); set('arch', 0); set('sub', 0); set('voices', 0); set('metal', 0.008)
    } else {
      set('pad', 0); set('drone', 0.035); set('metal', 0)
    }
  }

  setVolumes(s: Settings) {
    this.vol = { master: s.volMaster, music: s.volMusic, sfx: s.volSfx, amb: s.volAmb, voice: s.volVoice }
    if (!this.ready) return
    this.master.gain.value = s.volMaster; this.music.gain.value = s.volMusic; this.sfxBus.gain.value = s.volSfx; this.amb.gain.value = s.volAmb; this.voice.gain.value = s.volVoice
  }
  suspend(v: boolean) { if (!this.ready) return; if (v) this.ctx.suspend(); else this.ctx.resume() }

  // ───── эффекты ─────
  private out(pos?: THREE.Vector3 | null): AudioNode {
    const c = this.ctx
    if (!pos) return this.sfxBus
    const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 7; p.rolloffFactor = 1.3; p.maxDistance = 400
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z
    let node: AudioNode = p
    if (!X.phys.los(X.camera.position, pos)) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; lp.connect(p); node = lp }
    p.connect(this.sfxBus); p.connect(this.revSend)
    return node
  }
  private noise(dest: AudioNode, dur: number, f: number, q: number, gain: number, type: BiquadFilterType = 'bandpass', t0 = 0) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q
    const g = c.createGain(); const t = c.currentTime + t0; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05)
  }
  private tone(dest: AudioNode, f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine', t0 = 0) {
    const c = this.ctx; const o = c.createOscillator(); o.type = type; const t = c.currentTime + t0
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05)
  }
  shot(type: string, pos?: THREE.Vector3 | null) {
    if (!this.ready) return
    const o = this.out(pos)
    const big = type === 'sniper' ? 1.6 : type === 'shotgun' ? 1.4 : type === 'rifle' ? 1.2 : type === 'pistol' ? 0.8 : 0.9
    if (type === 'energy') { this.tone(o, 900, 120, 0.25, 0.3, 'sawtooth'); this.noise(o, 0.15, 3000, 1, 0.15); return }
    if (type === 'drone') { this.tone(o, 1400, 300, 0.12, 0.12, 'square'); return }
    this.noise(o, 0.18 * big, 1600, 0.7, 0.55 * big); this.tone(o, 140, 40, 0.2 * big, 0.5 * big); this.noise(o, 0.5 * big, 300, 0.5, 0.2 * big, 'lowpass')
    if (type === 'melee') { this.noise(o, 0.12, 700, 1, 0.25) }
  }
  impact(pos: THREE.Vector3, kind: string) {
    if (!this.ready) return
    const o = this.out(pos)
    if (kind === 'flesh') { this.noise(o, 0.1, 500, 1, 0.3); this.tone(o, 110, 60, 0.1, 0.2) }
    else if (kind === 'wood') { this.noise(o, 0.1, 900, 2, 0.25); this.tone(o, 200, 90, 0.08, 0.15, 'triangle') }
    else { this.noise(o, 0.08, 2500, 3, 0.2); this.tone(o, 1800 + Math.random() * 800, 900, 0.06, 0.08, 'triangle') }
  }
  explosion(pos: THREE.Vector3) {
    if (!this.ready) return
    const o = this.out(pos)
    this.noise(o, 1.4, 260, 0.4, 1.2, 'lowpass'); this.tone(o, 90, 20, 1.2, 1.0); this.noise(o, 0.4, 2000, 0.5, 0.6)
  }
  footstep(surface: FootstepSurface, gait: FootstepGait = 'walk') {
    if (!this.ready) return
    for (const p of footstepLayers(surface, gait)) {
      if (p.kind === 'noise') this.noise(this.sfxBus, p.duration, p.frequency, p.q ?? 1, p.gain, 'bandpass', p.delay ?? 0)
      else this.tone(this.sfxBus, p.frequency, p.end ?? p.frequency, p.duration, p.gain, 'sine', p.delay ?? 0)
    }
  }
  sfx(name: string) {
    if (!this.ready) return
    const o = this.sfxBus
    switch (name) {
      case 'hurt': this.tone(o, 160, 70, 0.25, 0.4, 'sawtooth'); this.noise(o, 0.2, 400, 1, 0.3); break
      case 'step': this.footstep('dust'); break
      case 'click': this.tone(o, 1400, 1100, 0.04, 0.12, 'square'); break
      case 'dry': this.tone(o, 300, 200, 0.05, 0.2, 'square'); break
      case 'reload': this.noise(o, 0.05, 2200, 3, 0.2); this.tone(o, 500, 300, 0.1, 0.12, 'square', 0.35); this.noise(o, 0.05, 1800, 3, 0.25, 'bandpass', 0.7); break
      case 'use': this.tone(o, 500, 900, 0.12, 0.15, 'triangle'); break
      case 'coin': this.tone(o, 1500, 2400, 0.1, 0.12, 'triangle'); this.tone(o, 2000, 3200, 0.1, 0.1, 'triangle', 0.07); break
      case 'craft': this.noise(o, 0.1, 1200, 2, 0.25); this.tone(o, 300, 600, 0.2, 0.15, 'square'); break
      case 'door': this.tone(o, 70, 55, 0.9, 0.35, 'sawtooth'); this.noise(o, 0.8, 200, 0.6, 0.2, 'lowpass'); break
      case 'pickup': this.tone(o, 700, 1100, 0.08, 0.1, 'triangle'); break
      case 'term': this.tone(o, 2000, 2400, 0.05, 0.08, 'square'); break
      case 'ok': this.tone(o, 600, 1200, 0.15, 0.15, 'triangle'); this.tone(o, 900, 1800, 0.15, 0.1, 'triangle', 0.1); break
      case 'bad': this.tone(o, 300, 120, 0.3, 0.2, 'sawtooth'); break
      case 'hit': this.tone(o, 1800, 1200, 0.05, 0.18, 'square'); break
      case 'level': [0, 1, 2].forEach((i) => this.tone(o, 400 * Math.pow(1.5, i), 400 * Math.pow(1.5, i), 0.4, 0.12, 'triangle', i * 0.12)); break
      case 'alarm': for (let i = 0; i < 3; i++) this.tone(o, 900, 600, 0.3, 0.2, 'square', i * 0.35); break
    }
  }

  // ───── динамическая музыка и окружение ─────
  private schedule() {
    if (!this.ready || this.ctx.state !== 'running') return
    const c = this.ctx; const s = this.state
    const stepLen = 60 / 72 / 4
    while (this.nextT < c.currentTime + 0.25) {
      const t = this.nextT - c.currentTime
      const k = this.step16 % 32
      const level = s.combat ? 2 : s.threat > 0.15 ? 1 : 0
      if (level >= 1) {
        if (level === 2 && [0, 6, 10, 16, 22, 27].includes(k)) { this.tone(this.music, 90, 36, 0.35, 0.55, 'sine', t); this.noise(this.music, 0.05, 140, 1, 0.3, 'lowpass', t) }
        if (level === 2 && [4, 12, 20, 28, 29].includes(k)) { this.noise(this.music, 0.18, 1800, 1.5, 0.22, 'bandpass', t); this.tone(this.music, 190, 110, 0.12, 0.12, 'square', t) }
        if (level === 2 && k % 2 === 1 && Math.sin(k * 7.3) > -0.2) this.noise(this.music, 0.03, 7000, 1, 0.06, 'highpass', t)
        if (level === 2 && [3, 19].includes(k)) this.tone(this.music, 880, 880, 0.6, 0.04, 'triangle', t)
        if ([0, 8, 16, 24].includes(k)) this.tone(this.music, [41.2, 41.2, 49, 36.7][(k / 8) | 0], [41.2, 41.2, 49, 36.7][(k / 8) | 0] * 0.98, 1.6, level === 2 ? 0.35 : 0.2, 'sawtooth', t)
      }
      this.step16++; this.nextT += stepLen
    }
  }
  update(dt: number, st: AudioState) {
    if (!this.ready) return
    this.state = st
    const c = this.ctx; const T = c.currentTime
    const set = (n: string, v: number, tc = 1.5) => this.g[n].gain.setTargetAtTime(v, T, tc)
    const inSet = st.zone === 'settlement'
    const LV = ambienceLevels(st)
    set('drone', LV.drone, 1.2)
    set('pad', LV.pad, 2.5)
    set('arch', LV.arch, 2)
    set('sub', LV.sub, 1)
    set('wind', LV.wind, 1.5)
    set('hum', LV.hum, 2)
    // поселение «дышит»: говор слышен днём, ночью стихает; кузня звенит только у поселения и не в бою
    set('voices', LV.voices, 2.5)
    set('metal', LV.metal, 3)
    if (this.voicesFilter) this.voicesFilter.frequency.setTargetAtTime(560 + Math.sin(T * 0.17) * 90 + Math.sin(T * 0.43) * 45, T, 0.8)
    // редкие бытовые звуки: молот, скрип, дальний разговор — «сцена живёт», пока игрок стоит
    if (inSet && !st.combat && !st.indoor) {
      this.villageT -= dt
      if (this.villageT <= 0) {
        this.villageT = 7 + Math.random() * 14
        const r = Math.random()
        if (r < 0.45) { this.tone(this.amb, 880 + Math.random() * 500, 620, 0.28, 0.055, 'triangle', 0.02); this.noise(this.amb, 0.05, 2600, 4, 0.05, 'bandpass', 0.02) }
        else if (r < 0.75) { this.noise(this.amb, 0.16, 900, 1.4, 0.05, 'lowpass', 0.05) }
        else { this.tone(this.amb, 214, 196, 0.5, 0.03, 'sine', 0.01); this.tone(this.amb, 320, 300, 0.45, 0.02, 'triangle', 0.12) }
      }
    }
    this.windFilter.frequency.setTargetAtTime(380 + Math.sin(T * 0.23) * 160 + Math.sin(T * 0.071) * 100, T, 0.5)
    // счётчик Гейгера
    if (st.rad > 0.08) { this.geigerT -= dt; if (this.geigerT < 0) { this.geigerT = (0.5 - st.rad * 0.4) * (0.3 + Math.random() * 1.4); this.noise(this.sfxBus, 0.015, 3500, 2, 0.35, 'highpass') } }
    // слушатель
    const L = c.listener; const p = X.camera.position
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(X.camera.quaternion)
    if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0 }
  }
}
export const audio = new AudioManager()
