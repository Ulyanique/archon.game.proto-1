// Ядро игры: рендерер (WebGL2), игровой цикл с фиксированным шагом физики, освещение, ввод, сохранения
import * as THREE from 'three'
import { X, updateFx } from './ctx'
import { Physics } from './physics'
import { World, Atmosphere, MegaManager, lampMats, lampColor } from './world'
import { heightAt, radAt, siteAt } from './terrain'
import { mat } from './materials'
import { audio, type AudioState } from './audio'
import { spawnSpec, despawnChunk, syncProps, renderProps, stepPropLogic, updateDoors, updateLifts, updateSecrets, updateTerminalsGlow, spawnDrop } from './interact'
import { spawnCompanion, removeCompanion } from './actors'
import { stepProjectiles, damagePlayer } from './combat'
import {
  Input, createPlayer, initViewModel, updateViewModel, stepPlayer, lookUpdate, pollGamepad, tryFire, reload, throwGrenade, setTactical, quickSlot, cycleWeapon,
  tryGrab, releaseHeld, currentWeapon, camForward, eyeOffset, tacticalTarget, Carry, down, VM_TUNE,
} from './player'
import { G, useGame, type TabId } from '../game/store'
import { bus, advanceTime, weightOf, carryMax, openDialogue, hasPerk, equipWeapon, setFlag, flag } from '../game/logic'
import { derived, type Character } from '../game/rules'
import { writeSave, readSave } from './saves'
import { noise2, smooth } from './noise'
import { WorldEvents } from './events'
import { TitleBackdrop } from './titlebg'
import { navReset } from './navgrid'
import { markScouted } from '../game/jobs'
import { CHUNK } from './terrain'

const STEP = 1 / 60
const DAY_SECONDS = 1920
export const QUALITY = {
  low: { view: 3, phys: 2, shadow: 0, pr: 0.75, lights: 2 },
  medium: { view: 4, phys: 2, shadow: 1024, pr: 1, lights: 4 },
  high: { view: 5, phys: 2, shadow: 2048, pr: 1.25, lights: 6 },
  ultra: { view: 6, phys: 3, shadow: 4096, pr: 2, lights: 8 },
}
const DYN = new Set(['prop', 'pickup', 'container', 'terminal', 'door', 'device', 'secret', 'lift', 'enemy', 'npc'])
const MAX_LIGHTS = 8

export class Engine {
  canvas!: HTMLCanvasElement
  ready = false; running = false
  last = 0; acc = 0
  lamps: THREE.PointLight[] = []
  flash!: THREE.SpotLight
  dust!: THREE.Points
  lightT = 0; hudT = 0; saveT = 0; interactT = 0; fpsAcc = 0; fpsN = 0; slowT = 0
  cur: { act: () => void; prompt: string | null } | null = null
  fireQueued = 0
  eyeY = 1.6
  lastFlag = 0
  uiLock = false
  threatSmooth = 0
  gl2 = true
  contextLost = false
  deathT = 0
  survAcc = 0; timeAcc = 0

  async init(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const s = G().settings
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: s.quality !== 'low', powerPreference: 'high-performance' })
    this.gl2 = renderer.capabilities.isWebGL2
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.contextLost = true; G().note('Потеряна графика (WebGL). Восстановление…', 'bad') })
    canvas.addEventListener('webglcontextrestored', () => { this.contextLost = false; G().note('Графика восстановлена', 'good') })
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(s.fov, 1, 0.08, 6500)
    // Вторая камера только для view-model: у мира FOV 75°, и оружие на близком плане
    // растягивалось в «широкоугольный» клин. 54° даёт правдоподобную геометрию в руках.
    const vmCam = new THREE.PerspectiveCamera(54, 1, 0.01, 6)
    vmCam.rotation.order = 'YXZ'
    vmCam.layers.disableAll(); vmCam.layers.enable(2)
    X.renderer = renderer; X.scene = scene; X.camera = camera; X.vmCam = vmCam
    X.props = []; X.actors = []; X.interactables = []; X.projectiles = []; X.noises = []; X.propMods = {}; X.fxLights = []; X.fxMeshes = []; X.lifts = []; X.doors = []
    X.ts = 1; X.now = 0; X.raidAlarm = 0
    X.phys = await Physics.create()
    const k = X.phys.world.createCharacterController(0.02)
    k.setUp({ x: 0, y: 1, z: 0 }); k.enableAutostep(0.42, 0.2, false); k.enableSnapToGround(0.3); k.setMaxSlopeClimbAngle(Math.PI * 0.3); k.setMinSlopeSlideAngle(Math.PI * 0.38)
    k.setApplyImpulsesToDynamicBodies(true); k.setCharacterMass(80); k.setSlideEnabled(true)
    X.ctrl = k
    X.atmo = new Atmosphere(scene, 1024)
    X.world = new World(scene, X.phys)
    X.mega = new MegaManager(scene, X.phys)
    X.world.onActivate = (c) => { for (const sp of c.specs) if (DYN.has(sp.k)) spawnSpec(sp, c.key) }
    X.world.onDeactivate = (c) => despawnChunk(c.key)
    // пул источников света: количество постоянно (без перекомпиляции шейдеров)
    for (let i = 0; i < MAX_LIGHTS; i++) { const l = new THREE.PointLight(0xffaa55, 0, 30, 1.8); scene.add(l); this.lamps.push(l) }
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffaa55, 0, 28, 1.6); scene.add(l); X.fxLights.push({ l, t: 0, max: 1, i: 1 }) }
    this.flash = new THREE.SpotLight(0xfff0d0, 0, 45, 0.55, 0.5, 1.4); camera.add(this.flash); this.flash.position.set(0.1, -0.1, 0); this.flash.target.position.set(0, 0, -10); camera.add(this.flash.target)
    // пыль и пепел
    const n = 500, pos = new Float32Array(n * 3)
    for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 60
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xd8d0c0, size: 0.07, transparent: true, opacity: 0.45, depthWrite: false })); this.dust.frustumCulled = false; scene.add(this.dust)
    createPlayer(0, 3, 58)
    initViewModel()
    this.applyQuality()
    this.bindEvents()
    this.ready = true
    ;(window as any).__archon = { X, engine: this, tune: VM_TUNE, G: G }
    this.resize()
    this.startTitleBackdrop()
    requestAnimationFrame(this.frame)
  }

  /** Фон титульного экрана: отдельная сцена, живёт только на экране заголовка. */
  titleBg?: TitleBackdrop
  async startTitleBackdrop() {
    try {
      const b = new TitleBackdrop()
      await b.build()
      b.resize(window.innerWidth, window.innerHeight)
      this.titleBg = b
      useGame.setState({ titleReady: true })
    } catch (e) { console.warn('Фон заголовка недоступен', e) }
  }
  stopTitleBackdrop() {
    this.titleBg?.dispose(); this.titleBg = undefined
  }

  applyQuality() {
    const q = QUALITY[G().settings.quality]
    X.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pr))
    const sh = G().settings.shadows && q.shadow > 0
    X.renderer.shadowMap.enabled = sh
    X.atmo.setShadow(sh ? q.shadow : 0)
    X.world.setQuality(q.view, sh)
    X.world.physR = q.phys
    this.maxLights = q.lights
    this.lamps.forEach((l, i) => { l.visible = i < q.lights })
    X.camera.fov = G().settings.fov
    this.resize()
  }
  maxLights = 4

  resize = () => {
    if (!this.canvas || !X.renderer) return
    this.titleBg?.resize(window.innerWidth, window.innerHeight)
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight
    X.renderer.setSize(w, h, false); X.camera.aspect = w / h; X.camera.updateProjectionMatrix()
    if (X.vmCam) { X.vmCam.aspect = w / h; X.vmCam.updateProjectionMatrix() }
  }

  // ───── ввод ─────
  bindEvents() {
    window.addEventListener('resize', this.resize)
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas
      const s = G()
      useGame.setState({ locked })
      if (!locked && s.screen === 'game' && !s.menu && !s.dialogue && !s.terminal && !s.shop && !s.gameOver && !s.paused && this.running) useGame.setState({ paused: true })
    })
    document.addEventListener('visibilitychange', () => { audio.suspend(document.hidden) })
    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', (e) => { Input.keys.delete(e.code) })
    window.addEventListener('blur', () => { Input.keys.clear(); Input.mouse.clear() })
    this.canvas.addEventListener('mousedown', (e) => {
      const s = G(); if (s.screen !== 'game') return
      if (!s.locked && !s.menu && !s.dialogue && !s.terminal && !s.shop && !s.gameOver && !s.paused) { this.lock(); return }
      if (!s.locked) return
      Input.mouse.add(e.button)
      if (e.button === 0) { if (X.player.held) releaseHeld(true); else this.fireQueued = 0.15 }
    })
    window.addEventListener('mouseup', (e) => { Input.mouse.delete(e.button) })
    window.addEventListener('mousemove', (e) => { if (G().locked) { Input.dx += e.movementX; Input.dy += e.movementY } })
    window.addEventListener('wheel', (e) => { if (G().locked && G().screen === 'game') cycleWeapon(e.deltaY > 0 ? 1 : -1) }, { passive: true })
    window.addEventListener('contextmenu', (e) => e.preventDefault())
    bus.on('drop', (id: string, n: number) => {
      camForward(this._f)
      spawnDrop(id, n, X.camera.position.clone().addScaledVector(this._f, 1.0), this._f.clone().multiplyScalar(3))
    })
    bus.on('recruit', () => spawnCompanion())
    bus.on('companion_leave', () => removeCompanion())
    bus.on('openShop', (id: string) => useGame.setState({ shop: { id, npcName: id }, dialogue: null }))
    bus.on('dialogue', (npc: string, node: string) => { useGame.setState({ terminal: null }); setFlag('tut_talk'); openDialogue(npc, node) })
    bus.on('usePressed', () => this.useAction())
    bus.on('dialogueOpen', () => { document.exitPointerLock?.() })
    bus.on('dialogueClose', () => { const s = G(); if (s.screen === 'game' && !s.gameOver && !s.menu && !s.terminal && !s.shop) setTimeout(() => { if (!G().dialogue && !G().shop && !G().terminal && !G().menu) this.lock() }, 30) })
    useGame.subscribe((s, p) => { if ((s.terminal && !p.terminal) || (s.shop && !p.shop) || (s.jobsOpen && !p.jobsOpen)) document.exitPointerLock?.() })
    bus.on('death', () => { document.exitPointerLock?.(); this.deathT = 0 })
    bus.on('levelup', () => audio.sfx('level'))
    bus.on('sfx', (n: string) => audio.sfx(n))
    bus.on('quest', () => audio.sfx('ok'))
  }
  _f = new THREE.Vector3()
  lock() { try { const p = this.canvas.requestPointerLock() as any; if (p && p.catch) p.catch(() => {}) } catch { /* ignore */ } audio.init(); audio.setVolumes(G().settings) }
  unlock() { document.exitPointerLock?.() }
  resume() { useGame.setState({ paused: false }); this.lock() }

  openTab(tab: TabId) {
    const s = G()
    if (s.dialogue || s.terminal || s.shop || s.gameOver) return
    if (s.menu === tab) { this.closeUI(); return }
    setFlag('tut_menu')
    useGame.setState({ menu: tab, paused: false }); this.unlock()
  }
  closeUI() {
    const s = G()
    if (s.dialogue) bus.emit('dialogueClose')
    useGame.setState({ menu: null, dialogue: null, terminal: null, shop: null, jobsOpen: false, paused: false })
    if (s.screen === 'game' && !s.gameOver) this.lock()
  }

  onKey = (e: KeyboardEvent) => {
    const s = G(); if (s.screen !== 'game') return
    const B = s.settings.bindings
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'F5'].includes(e.code) && e.code !== 'F5') e.preventDefault()
    if (e.repeat) return
    Input.keys.add(e.code)
    if (s.gameOver) return
    const uiOpen = !!(s.menu || s.dialogue || s.terminal || s.shop || s.jobsOpen)
    if (e.code === 'Escape') {
      if (uiOpen) this.closeUI()
      else if (s.paused) this.resume()
      else { useGame.setState({ paused: true }); this.unlock() }
      return
    }
    if (s.paused) return
    const tabKeys: [string, TabId][] = [
      [B.inventory, 'inventory'], [B.character, 'character'], [B.map, 'map'], [B.journal, 'quests'],
      [B.skills, 'skills'], [B.factions, 'factions'], [B.archive, 'archive'],
    ]
    for (const [k, t] of tabKeys) if (e.code === k) { this.openTab(t); return }
    if (e.code === B.menu) { if (s.menu) this.closeUI(); else this.openTab('character'); return }
    if (uiOpen) return
    if (!s.locked) return
    if (e.code === B.use) this.useAction()
    else if (e.code === B.reload) reload()
    else if (e.code === B.grab) tryGrab()
    else if (e.code === B.grenade) throwGrenade()
    else if (e.code === B.tactical) setTactical(!s.tactical)
    else if (e.code === B.aimpart) { const order = ['head', 'torso', 'arms', 'legs'] as const; useGame.setState({ aimPart: order[(order.indexOf(s.aimPart) + 1) % 4] }) }
    else if (e.code === B.holster) equipWeapon('fists')
    else if (e.code === B.flash) { X.player.flash = !X.player.flash; audio.sfx('click') }
    else if (/^Digit[1-8]$/.test(e.code)) quickSlot(+e.code.slice(5) - 1)
  }
  useAction() { if (this.cur) { this.cur.act(); audio.sfx('click') } }

  // ───── новая игра / загрузка ─────
  newGame(ch: Character) {
    const bgItems: Record<string, [string, number][]> = {
      courier: [['ar_coat', 1], ['d_water', 2]], technician: [['t_toolkit', 1], ['c_circuit', 3]], deserter: [['w_smg', 1], ['a_9mm', 30], ['ar_jumpsuit', 1]], sleeper: [['t_scanner', 1], ['m_antibio', 1]],
    }
    const arc: Record<string, [string, number][]> = { tech: [['t_hackkit', 1]], diplomat: [], fighter: [['w_shotgun', 1], ['a_12g', 12], ['m_stim', 1]], shadow: [['t_lockpick', 2]], custom: [] }
    const inv: Record<string, number> = { w_crowbar: 1, w_pistol: 1, a_9mm: 24, m_stim: 2, m_bandage: 2, f_ration: 2, d_water: 2, ar_jumpsuit: 1, g_frag: 1 }
    for (const [i, n] of [...(bgItems[ch.background] ?? []), ...(arc[ch.archetype] ?? [])]) inv[i] = (inv[i] ?? 0) + n
    const d = derived(ch)
    useGame.setState({
      character: { ...ch, skillPoints: 0, perkPoints: 0 }, hp: d.hpMax, stamina: d.staminaMax, ap: d.apMax, hunger: 0, thirst: 0, rad: 0, bleeding: false, infection: false,
      inventory: inv, equipped: { weapon: 'w_pistol', armor: inv.ar_coat ? 'ar_coat' : 'ar_jumpsuit' }, quick: ['w_pistol', 'w_crowbar', 'm_stim', 'm_bandage', null, null, null, null], mags: { w_pistol: 12, w_smg: 30, w_shotgun: 6 }, cond: {},
      money: 140 + (ch.background === 'courier' ? 60 : 0) + (ch.archetype === 'diplomat' ? 120 : 0), flags: { power: 0.35 }, quests: {}, rep: { settlers: 0, cult: 0, machines: -10, raiders: 0 },
      lore: ['archon'], discovered: [], companion: { id: 'kira', active: false, approval: 0, waiting: false, present: false }, time: 9.5, economy: { energy: 0.25, food: 0, water: 0, metal: 0, electronics: 0, medical: 0 }, stats: { kills: 0, peaceful: 0, secrets: 0 },
      log: [], notes: [], gameOver: false, tactical: false, dialogue: null, terminal: null, shop: null, menu: null, paused: false, screen: 'game', intro: true, target: null, hacked: {},
    })
    this.stopTitleBackdrop()
    this.reset({ x: 0, y: 0, z: 58, yaw: 0, pitch: 0 }, {})
    setTimeout(() => useGame.setState({ intro: false }), 14000)
  }

  reset(p: { x: number; y: number; z: number; yaw: number; pitch: number }, propMods: Record<string, [number, number, number]>) {
    // очистка мира
    X.world.clearAll()
    for (const a of [...X.actors]) a.dispose()
    X.actors = []; X.interactables = []; X.props.forEach((q) => { X.scene.remove(q.mesh); try { X.phys.removeBody(q.body) } catch { /* уже удалено */ } }); X.props = []; X.projectiles.forEach((q) => X.scene.remove(q.mesh)); X.projectiles = []
    X.propMods = { ...propMods }
    navReset()
    const gy = heightAt(p.x, p.z)
    const P = X.player
    P.dead = false; P.held = null; P.vel.set(0, 0, 0); P.pos.set(p.x, (p.y || gy) + 1.2, p.z); P.prev.copy(P.pos); P.yaw = p.yaw; P.pitch = p.pitch; P.crouch = false; P.col.setHalfHeight(0.55)
    P.body.setTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, true); P.invuln = 2; P.jam = false; P.reload = 0
    X.world.warm(p.x, p.z, 1)
    // чтобы игрок не провалился сквозь террейн, ставим его над поверхностью
    const hit = X.phys.raycast(new THREE.Vector3(p.x, gy + 60, p.z), new THREE.Vector3(0, -1, 0), 200, undefined, (c) => X.phys.owners.get(c.handle)?.kind !== 'actor')
    if (hit) { P.pos.y = hit.point.y + 0.95; P.prev.copy(P.pos); P.body.setTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, true) }
    if (G().companion.active) spawnCompanion()
    this.startPos.set(p.x, p.y, p.z)
    this.events = new WorldEvents()
    this.running = true
    useGame.setState({ screen: 'game' })
    this.acc = 0
    X.now = 0
    this.last = performance.now()
  }

  snapshot() {
    const s = G(); const P = X.player
    const keys = ['character', 'hp', 'stamina', 'ap', 'hunger', 'thirst', 'rad', 'bleeding', 'infection', 'inventory', 'equipped', 'quick', 'mags', 'cond', 'money', 'flags', 'quests', 'rep', 'lore', 'discovered', 'companion', 'time', 'economy', 'stats', 'hacked'] as const
    const o: any = {}
    for (const k of keys) o[k] = (s as any)[k]
    // сохраняем изменения мира: состояние выгруженных объектов
    const mods = { ...X.propMods }
    for (const p of X.props) { if (p.kind === 'corpse' || p.kind === 'item') continue; const t = p.body.translation(); if (Math.hypot(t.x - p.home[0], t.y - p.home[1], t.z - p.home[2]) > 0.4) mods[p.id] = [t.x, t.y, t.z] }
    o.pos = { x: P.pos.x, y: P.pos.y - 0.9, z: P.pos.z, yaw: P.yaw, pitch: P.pitch }
    o.propMods = mods
    return o
  }
  async saveGame(slot: string) {
    const s = G(); if (s.screen !== 'game' || s.gameOver) return false
    const site = siteAt(X.player.pos.x, X.player.pos.z)
    const label = `${site && Math.hypot(X.player.pos.x - site.x, X.player.pos.z - site.z) < site.r + 20 ? site.name : 'Пустошь'} · ур. ${s.character.level} · ${Math.round(s.time % 24)}ч`
    try { await writeSave(slot, this.snapshot(), label); if (slot !== 'auto') s.note('Игра сохранена', 'good'); return true } catch { s.note('Ошибка сохранения', 'bad'); return false }
  }
  async loadGame(slot: string) {
    const r = await readSave(slot)
    if (!r) { G().note('Сохранение повреждено или отсутствует', 'bad'); return false }
    const d = r.data
    const patch: any = {}
    for (const k of ['character', 'hp', 'stamina', 'ap', 'hunger', 'thirst', 'rad', 'bleeding', 'infection', 'inventory', 'equipped', 'quick', 'mags', 'cond', 'money', 'flags', 'quests', 'rep', 'lore', 'discovered', 'companion', 'time', 'economy', 'stats', 'hacked']) if (d[k] !== undefined) patch[k] = d[k]
    useGame.setState({ ...patch, gameOver: false, tactical: false, dialogue: null, terminal: null, shop: null, menu: null, paused: false, screen: 'game', target: null })
    this.reset({ x: d.pos.x, y: d.pos.y, z: d.pos.z, yaw: d.pos.yaw, pitch: d.pos.pitch }, d.propMods ?? {})
    if (r.restoredFromBackup) G().note('Основное сохранение повреждено — загружена резервная копия', 'warn')
    this.lock()
    return true
  }
  quitToTitle() { this.running = false; useGame.setState({ screen: 'title', menu: null, paused: false, dialogue: null, terminal: null, shop: null }); this.unlock() }

  // ───── цикл ─────
  frame = (t: number) => {
    requestAnimationFrame(this.frame)
    if (!this.ready) return
    const dt = Math.min(0.1, (t - this.last) / 1000 || 0.016); this.last = t
    if (this.contextLost) return
    const s = G()
    if (!this.running || s.screen !== 'game') {
      if (s.screen === 'title' && this.titleBg) {
        this.titleBg.update(Math.min(0.05, dt))
        X.renderer.render(this.titleBg.scene, this.titleBg.cam)
      } else { X.renderer.render(X.scene, X.camera) }
      return
    }
    const uiPause = !!(s.menu || s.dialogue || s.terminal || s.shop || s.paused)
    const target = s.tactical ? 0.1 : 1
    X.ts += (target - X.ts) * Math.min(1, dt * 7)
    pollGamepad()
    if (Input.pad.fire && !Input.mouse.has(0)) this.fireQueued = Math.max(this.fireQueued, 0.05)
    if (!uiPause) {
      this.acc += dt * X.ts
      let steps = 0
      while (this.acc >= STEP && steps < 6) { this.fixedStep(STEP); this.acc -= STEP; steps++ }
      if (steps === 6) this.acc = 0
      this.survAcc += dt * X.ts; this.timeAcc += dt
      if (this.survAcc >= 0.1) { this.survival(this.survAcc); this.survAcc = 0 }
      if (this.timeAcc >= 0.25) { advanceTime(this.timeAcc / (DAY_SECONDS / 24)); this.timeAcc = 0 }
    }
    const alpha = uiPause ? 1 : Math.min(1, this.acc / STEP) * (X.ts < 0.99 ? 1 : 1)
    if (!uiPause) lookUpdate(dt)
    this.weaponInput(dt, uiPause)
    this.render(dt, alpha, uiPause)
    // fps и адаптивное качество
    this.fpsAcc += dt; this.fpsN++
    if (this.fpsAcc > 1) {
      const fps = Math.round(this.fpsN / this.fpsAcc); this.fpsAcc = 0; this.fpsN = 0
      if (s.settings.showFps) useGame.setState({ fps })
      if (fps < 28) { this.slowT++; if (this.slowT >= 6 && X.world.viewR > 3) { X.world.viewR--; this.slowT = 0; s.note('Адаптивная графика: дальность прорисовки снижена', 'warn') } } else this.slowT = 0
    }
  }

  weaponInput(dt: number, ui: boolean) {
    const P = X.player; const w = currentWeapon()
    if (ui || P.dead || !G().locked) return
    this.fireQueued -= dt
    const holding = Input.mouse.has(0) || Input.pad.fire
    if (w.type === 'throw') return
    if (holding && w.auto) tryFire()
    else if (this.fireQueued > 0 && !P.held) { tryFire(); if (P.fireCd > 0.01) this.fireQueued = 0 }
  }

  fixedStep(dt: number) {
    X.now += dt
    updateLifts(dt); updateDoors(dt); updateSecrets(dt)
    stepPlayer(dt)
    const P = X.player
    for (const a of X.actors) {
      const dx = a.pos.x - P.pos.x, dz = a.pos.z - P.pos.z
      if (a.kind === 'companion' || dx * dx + dz * dz < 120 * 120) a.update(dt)
    }
    stepProjectiles(dt)
    stepPropLogic(dt)
    X.phys.step()
    syncProps()
    X.noises = X.noises.filter((n) => X.now - n.t < 1.2)
    this.tutorial()
    this.events.update()
  }

  survival(dt: number) {
    const s = G(); const P = X.player; if (P.dead) return
    const d = derived(s.character)
    const upd: any = {}
    // выносливость
    let st = s.stamina
    if (P.sprint && P.moving) st -= 14 * dt; else if (P.breath) st -= 6 * dt; else st += (s.hunger > 90 || s.thirst > 90 ? 6 : 17) * dt * (s.infection ? 0.6 : 1)
    upd.stamina = Math.max(0, Math.min(d.staminaMax, st))
    // AP: в тактике медленная базовая регенерация (с перком — вдвое быстрее)
    if (!s.tactical) upd.ap = Math.min(d.apMax, s.ap + (d.apMax / 6) * dt)
    else upd.ap = Math.min(d.apMax, s.ap + (hasPerk('quick') ? 0.7 : 0.35) * dt)
    // здоровье
    let hp = s.hp
    const k = s.settings.survival
    if (X.now - P.lastHurt > 8 && s.hunger < 85 && s.thirst < 85 && !s.bleeding) hp += 0.35 * dt * (1 + s.character.special.E * 0.05)
    if (s.bleeding && k > 0) hp -= 1.1 * dt * (k === 2 ? 1.5 : 1)
    if (s.infection && k > 0) hp -= 0.25 * dt
    if ((s.hunger > 97 || s.thirst > 97) && k > 0) hp -= 0.5 * dt
    // радиация
    const r = radAt(P.pos.x, P.pos.z)
    let rad = s.rad
    if (r > 0.12 && k > 0) rad += r * 4.5 * (1 - d.radResist) * dt * (k === 2 ? 1.6 : 1)
    else rad = Math.max(0, rad - 0.04 * dt)
    upd.rad = Math.min(100, rad)
    if (rad > 55 && k > 0) hp -= ((rad - 55) / 45) * 0.9 * dt
    hp = Math.min(d.hpMax, hp)
    if (hp <= 0 && s.hp > 0) { damagePlayer(9999); upd.hp = 1 } else upd.hp = hp
    useGame.setState(upd)
    Carry.ratio = weightOf() / carryMax()
    if (Carry.ratio > 1 && X.now - this.lastFlag > 20) { this.lastFlag = X.now; s.note('Перегруз — вы двигаетесь медленнее', 'warn') }
    if (s.bleeding && Math.random() < dt * 0.4) { /* капли */ }
  }

  render(dt: number, alpha: number, ui: boolean) {
    const s = G(); const P = X.player; const cam = X.camera
    // позиция камеры
    const tgtEye = eyeOffset()
    this.eyeY += (tgtEye - this.eyeY) * Math.min(1, dt * 14)
    const px = P.prev.x + (P.pos.x - P.prev.x) * alpha, py = P.prev.y + (P.pos.y - P.prev.y) * alpha, pz = P.prev.z + (P.pos.z - P.prev.z) * alpha
    const bob = P.moving ? Math.sin(P.legT * 1.0) * (P.sprint ? 0.045 : 0.025) : 0
    const w = currentWeapon()
    cam.position.set(px, py + this.eyeY + bob, pz)
    if (P.dead) { this.deathT += dt; cam.position.y = py + 0.2 + Math.max(0, 0.5 - this.deathT); cam.rotation.set(Math.min(0.2, P.pitch), P.yaw, Math.min(1.4, this.deathT * 1.2), 'YXZ') }
    else cam.rotation.set(P.pitch + P.recoil * 0.012, P.yaw, (P.moving ? Math.cos(P.legT * 0.5) * 0.004 : 0) + (down('crouch') ? 0 : 0), 'YXZ')
    // FOV
    const baseFov = s.settings.fov
    const targetFov = P.aiming && !P.dead ? baseFov / Math.max(1.1, w.zoom) : baseFov + (P.sprint ? 5 : 0)
    cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 12); cam.updateProjectionMatrix()
    // игровые объекты
    for (const a of X.actors) a.render(alpha, dt)
    renderProps(alpha)
    updateViewModel(dt)
    updateFx(dt)
    updateTerminalsGlow(X.now)
    // мир
    X.world.update(P.pos.x, P.pos.z, ui ? 0 : 1)
    X.world.updateFires(dt)
    X.atmo.storm = smooth(0.2, 0.55, noise2(s.time * 0.05, 3.3)) * 0.8
    const rad = radAt(P.pos.x, P.pos.z)
    X.atmo.update(cam.position, s.time, rad, dt)
    X.mega.update(P.pos.x, P.pos.z, X.atmo.fogCol, X.atmo.night)
    this.updateDust(dt)
    this.updateLights(dt)
    mat('bio')
    ;(mat('bio') as THREE.MeshStandardMaterial).emissiveIntensity = s.flags.archive_dead ? 0.03 : 0.45 + Math.sin(X.now * 1.5) * 0.1
    this.interact(dt)
    this.hud(dt)
    // музыка и аудио
    const site = siteAt(P.pos.x, P.pos.z)
    const inSite = site && Math.hypot(P.pos.x - site.x, P.pos.z - site.z) < site.r + 10
    if (inSite && site.type !== 'hub') markScouted(site.type)
    const as: AudioState = { threat: this.threatSmooth, combat: this.combat, night: X.atmo.night, rad, indoor: this.isIndoor(), zone: inSite ? (site!.type === 'hub' || site!.type === 'hamlet' ? 'settlement' : site!.type === 'archive' ? 'archon' : 'wild') : 'wild', hp: s.hp / derived(s.character).hpMax, moving: P.moving }
    audio.update(dt, as)
    // автосохранение
    this.saveT += dt
    if (this.saveT > 150 && s.settings.autosave && !P.dead && !ui && !this.combat) { this.saveT = 0; this.saveGame('auto') }
    X.renderer.render(X.scene, cam)
    this.renderViewModel()
  }

  /** Оружие рисуется отдельным проходом поверх мира: чистая глубина и свой FOV. */
  renderViewModel() {
    const vmCam = X.vmCam
    if (!vmCam) return
    vmCam.position.copy(X.camera.position); vmCam.quaternion.copy(X.camera.quaternion)
    X.renderer.autoClear = false
    X.renderer.clearDepth()
    X.renderer.render(X.scene, vmCam)
    X.renderer.autoClear = true
  }
  combat = false
  startPos = new THREE.Vector3(0, 0, 58)
  events = new WorldEvents()
  isIndoor() {
    const P = X.player; const hit = X.phys.raycast(P.pos, new THREE.Vector3(0, 1, 0), 12, P.body, (c) => { const o = X.phys.owners.get(c.handle); return !!o && o.kind === 'static' })
    return !!hit && hit.dist < 6
  }

  updateDust(dt: number) {
    const p = (this.dust.geometry.attributes.position as THREE.BufferAttribute)
    const c = X.camera.position
    const wind = X.atmo.storm * 6 + 0.6
    this.dust.position.set(0, 0, 0)
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) + wind * dt * 1.2, y = p.getY(i) - 0.15 * dt, z = p.getZ(i) + Math.sin(i + X.now * 0.3) * dt * 0.3
      if (x - c.x > 30) x -= 60; if (x - c.x < -30) x += 60
      if (y - c.y > 15) y -= 30; if (y - c.y < -15) y += 30
      if (z - c.z > 30) z -= 60; if (z - c.z < -30) z += 60
      p.setXYZ(i, x, y, z)
    }
    p.needsUpdate = true
    const m = this.dust.material as THREE.PointsMaterial
    m.opacity = 0.25 + X.atmo.storm * 0.4; m.size = 0.06 + X.atmo.storm * 0.06
  }

  updateLights(dt: number) {
    const s = G(); const P = X.player
    const power = Math.max(0, Math.min(1, (s.flags.power ?? 0.35) as number))
    const flick = power < 0.75 ? 0.55 + 0.45 * Math.abs(Math.sin(X.now * 13 + Math.sin(X.now * 31) * 3)) * (Math.random() < 0.06 ? 0.2 : 1) : 1
    lampMats.hub.emissiveIntensity = 0.15 + 2.2 * power * flick
    lampMats.red.emissiveIntensity = 0.8 + Math.sin(X.now * 3) * 0.9
    lampMats.amber.emissiveIntensity = 1.8 + Math.sin(X.now * 9) * 0.15
    this.lightT -= dt
    if (this.lightT <= 0) {
      this.lightT = 0.25
      const lamps = X.world.lampsNear(P.pos.x, P.pos.z, 80)
      // Внутри помещения внешние фонари не должны светить сквозь стены: оставляем
      // только ближайшие к игроку источники, остальные гасим проксимити-затуханием.
      const indoor = this.isIndoor()
      const near = lamps.map((l) => ({ ...l, score: l.d - (indoor && l.y > P.pos.y + 1.6 ? 4 : 0) }))
        .sort((a, b) => a.score - b.score)
      this.assigned = near.filter((l) => l.kind !== 'hub' || power > 0.04).slice(0, this.maxLights)
    }
    for (let i = 0; i < MAX_LIGHTS; i++) {
      const L = this.lamps[i]; const a = this.assigned[i]
      if (!a || i >= this.maxLights) { L.intensity += (0 - L.intensity) * Math.min(1, dt * 10); continue }
      L.position.set(a.x, a.y, a.z); L.color.setHex(lampColor[a.kind])
      let I = a.kind === 'hub' ? 70 * power * flick : a.kind === 'amber' ? 60 : a.kind === 'red' ? 18 + 18 * Math.max(0, Math.sin(X.now * 3)) : 30
      if (a.kind === 'hub' && power < 0.3) I = 70 * power * flick
      L.intensity += (I - L.intensity) * Math.min(1, dt * 8)
      L.distance = a.kind === 'amber' ? 30 : 26
    }
    this.flash.intensity = X.player.flash ? 120 : 0
  }
  assigned: ReturnType<World['lampsNear']> = []

  interact(dt: number) {
    this.interactT -= dt
    if (this.interactT > 0) return
    this.interactT = 0.05
    const s = G(); const P = X.player
    if (s.menu || s.dialogue || s.terminal || s.shop || P.dead) { if (s.interactPrompt) useGame.setState({ interactPrompt: null }); this.cur = null; return }
    camForward(this._f)
    const cam = X.camera.position
    let best: any = null; let bs = 0
    for (const it of X.interactables) {
      const p = it.pos(); const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z
      const d = Math.hypot(dx, dy, dz)
      if (d > 3.3 + it.radius * 0.5) continue
      const dot = (dx * this._f.x + dy * this._f.y + dz * this._f.z) / (d || 1)
      const need = d < it.radius + 0.5 ? 0.35 : 0.9 - it.radius * 0.05
      if (dot < need) continue
      const pr = it.prompt(); if (!pr) continue
      const score = dot * 2 - d * 0.2
      if (score > bs) { bs = score; best = { it, pr, d } }
    }
    if (best) {
      // линия видимости до объекта
      const hit = X.phys.raycast(cam, _dir.copy(best.it.pos()).sub(cam).normalize(), best.d, P.body, (c) => { const o = X.phys.owners.get(c.handle); return !o || o.kind === 'static' || o.kind === 'terrain' })
      if (hit && hit.dist < best.d - 1.1) best = null
    }
    const key = G().settings.bindings.use.replace('Key', '')
    this.cur = best ? { act: best.it.act, prompt: best.pr } : null
    const text = best ? `[${key}] ${best.pr}` : null
    // подсказка хвата
    let hold: string | null = null
    if (P.held) hold = '[ЛКМ] бросить · [F] отпустить'
    else if (!best) { const h = X.phys.raycast(cam, this._f, 3.2, P.body, (c) => X.phys.owners.get(c.handle)?.kind !== 'actor'); if (h?.owner?.kind === 'prop' && (h.owner.ref as any).kind !== 'grenade') hold = `[${G().settings.bindings.grab.replace('Key', '')}] схватить (${Math.round((h.owner.ref as any).mass)} кг)` }
    if (text !== s.interactPrompt || hold !== s.holdPrompt) useGame.setState({ interactPrompt: text, holdPrompt: hold })
  }

  /** Обучение: флаги ставятся по факту действия, шаги читает HUD */
  tutorial() {
    const s = G(); if (s.flags.tut_done) return
    const P = X.player
    if (!flag('tut_move') && (Math.abs(P.pos.x - this.startPos.x) > 4 || Math.abs(P.pos.z - this.startPos.z) > 4)) setFlag('tut_move')
    if (!flag('tut_tac') && s.tactical) setFlag('tut_tac')
    if (!flag('tut_quest') && Object.values(s.quests).some((q) => q.status === 'active')) setFlag('tut_quest')
    if (!flag('tut_jobs') && s.jobsOpen) setFlag('tut_jobs')
    if (!flag('tut_map') && s.menu === 'map') setFlag('tut_map')
    // все шаги закрыты — свернуть подсказку и запомнить в сейве
    if (!flag('tut_done') && ['tut_move', 'tut_menu', 'tut_talk', 'tut_shot', 'tut_tac', 'tut_grab', 'tut_quest', 'tut_jobs', 'tut_map'].every((k) => flag(k))) {
      setFlag('tut_done'); s.note('Обучение пройдено — удачи в пустоши', 'good')
    }
  }

  hud(dt: number) {
    this.hudT -= dt
    if (this.hudT > 0) return
    this.hudT = 0.1
    const s = G(); const P = X.player
    // угроза
    let threat = 0; let combat = false
    for (const a of X.actors) {
      if (a.dead || a.kind !== 'enemy') continue
      const d = a.pos.distanceTo(P.pos)
      if (a.state === 'engage' && d < 70) { threat = 1; if (d < 55) combat = true } else if (a.state === 'investigate' && d < 50) { threat = Math.max(threat, 0.4) } else if (d < 25 && a.hostileNow()) { threat = Math.max(threat, 0.18) }
    }
    this.threatSmooth += (threat - this.threatSmooth) * 0.2; this.combat = combat
    const radar: { x: number; z: number; k: number }[] = []
    const R = hasPerk('observer') ? 80 : 55
    for (const a of X.actors) { if (a.dead || a.kind === 'companion') continue; const dx = a.pos.x - P.pos.x, dz = a.pos.z - P.pos.z; if (dx * dx + dz * dz < R * R) radar.push({ x: dx, z: dz, k: a.kind === 'enemy' ? (a.hostileNow() ? 2 : 1) : a.hostile ? 2 : 0 }) }
    // цель под перекрестием
    let target = s.target
    if (!s.tactical) {
      const h = X.phys.raycast(X.camera.position, camForward(this._f), 70, P.body)
      if (h?.owner?.kind === 'actor') { const a = h.owner.ref as any; target = a.dead ? null : { name: a.name, hp: Math.max(0, a.hp), max: a.maxHp } } else target = null
    } else {
      const tt = tacticalTarget()
      target = tt ? { name: tt.actor.name, hp: Math.max(0, tt.actor.hp), max: tt.actor.maxHp, part: s.aimPart, chance: Math.round(tt.chance * 100) } : null
    }
    const dis = s.discovered
    const cx = Math.floor(P.pos.x / CHUNK) + ',' + Math.floor(P.pos.z / CHUNK)
    const patch: any = { pose: { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw }, radar, threat: this.threatSmooth, target, aiming: P.aiming }
    if (!dis.includes(cx)) {
      // открытие карты вокруг игрока (радиус 2 чанка); кап — чтобы сейв не пух бесконечно
      const extra: string[] = []
      const ccx = Math.floor(P.pos.x / CHUNK), ccz = Math.floor(P.pos.z / CHUNK)
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const k = ccx + i + ',' + (ccz + j); if (!dis.includes(k)) extra.push(k) }
      patch.discovered = [...dis, ...extra].slice(-3000)
    }
    useGame.setState(patch)
  }
}
const _dir = new THREE.Vector3()
export const engine = new Engine()
