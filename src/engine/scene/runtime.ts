import * as THREE from 'three'
import { addItem, advanceQuest, flag, hasItem, setFlag } from '../../game/logic'
import { G, useGame } from '../../game/store'
import { derived } from '../../game/rules'
import { spawnEnemy, spawnNpc } from '../actors'
import { audio } from '../audio'
import { damagePlayer } from '../combat/damage'
import { X, type Prop } from '../ctx'
import type { GraphVec3 } from '../graph/types'
import { despawnChunk, spawnSpec } from '../interact/spawning'
import { addInteract } from '../interact/registry'
import { removeProp } from '../interact/props'
import { LogicRuntime, type LogicHost } from '../logic/vm'
import { MaterialBaker } from '../material-graph/bake'
import { SceneMix } from '../scene-audio/mix'
import { applyLook } from '../scene-look/apply'
import type { Spec } from '../sites'
import { createBody, type SceneBody } from './bodies'
import { collectLamps, placeLamp } from './lamps'
import { LightPool, type SceneLamp } from './light-pool'
import { ObjectMotion } from './motion'
import type { SceneActorSavedState, SceneObjectSavedState, ScenePropSavedState, SceneRuntimeSavedState } from './save-state'
import type { SceneDocument, SceneObject, ScoreMood, Vec3 } from './types'
import { SceneWaterRuntime } from '../water/scene-water'
import { setSceneWater } from '../water/state'
import { SceneView, type ModelLoader, type ObjectView } from './view'

const DOWN = new THREE.Vector3(0, -1, 0)
const TEXTURE_SIZE = { low: 512, medium: 1024, high: 1024, ultra: 2048 } as Record<string, number>

/** Живая сцена внутри игры: физика, логика, свет, звук. Владеет всем, что создала, и полностью это освобождает. */
export class SceneRuntime {
  readonly view: SceneView
  readonly logic: LogicRuntime
  readonly key: string
  private readonly baker: MaterialBaker
  private readonly bodies = new Map<string, SceneBody>()
  private readonly motions = new Map<string, ObjectMotion>()
  private readonly moving = new Set<string>()
  private lamps: SceneLamp[] = []
  private lights: LightPool | null = null
  private water: SceneWaterRuntime | null = null
  private mix: SceneMix | null = null
  private mixReady = false
  private hours: number
  get currentHours(): number { return this.hours }
  private timeTrack: { from: number; to: number; time: number; seconds: number } | null = null
  private clockIn = 0
  private reported = 0
  private carrier: { id: string; matrix: THREE.Matrix4 } | null = null
  private readonly soundEnabled = new Map<string, boolean>()
  private readonly glowOverrides = new Map<string, number>()
  private moodOverride: ScoreMood | null = null

  constructor(readonly document: SceneDocument, loadModel: ModelLoader) {
    this.key = `scene:${document.id}`
    this.hours = document.look.time
    this.baker = new MaterialBaker(X.renderer, TEXTURE_SIZE[G().settings.quality] ?? 1024)
    const scripted = new Set(document.objects.filter((item) => item.logic?.nodes.length).map((item) => item.id))
    for (const [graph, owner] of [[document.logic, null], ...document.objects.filter((item) => item.logic).map((item) => [item.logic!, item.id] as const)] as [SceneDocument['logic'], string | null][])
      for (const id of LogicRuntime.movedObjects(graph, owner)) this.moving.add(id)
    // Дети движутся вместе с группой, значит и им нужна подвижная коллизия.
    for (let grown = true; grown;) { grown = false; for (const item of document.objects) if (item.parent && this.moving.has(item.parent) && !this.moving.has(item.id)) { this.moving.add(item.id); grown = true } }
    this.view = new SceneView({ baker: this.baker, loadModel, batch: (item) => !scripted.has(item.id) && !this.moving.has(item.id) && item.body !== 'dynamic' })
    this.logic = new LogicRuntime(this.host())
  }

  /** Модели должны быть загружены до появления игрока: иначе он провалится сквозь ещё пустой пол. */
  async prepare() {
    const waiting = this.document.objects.filter((item) => item.kind === 'model').length
    this.view.sync(this.document)
    for (let i = 0; waiting && i < 600; i++) {
      const pending = [...this.view.objects.values()].some((view) => view.source.kind === 'model' && !view.model && !this.view.errors.has(`object:${view.source.id}`))
      if (!pending) break
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  }

  get spawn() {
    const point = this.document.objects.find((item) => item.kind === 'spawn')
    const world = point && this.view.objects.get(point.id)?.root.getWorldPosition(new THREE.Vector3())
    return { x: world?.x ?? 0, y: world?.y ?? 0, z: world?.z ?? 0, yaw: ((point?.rotation[1] ?? 0) * Math.PI) / 180, pitch: 0 }
  }

  attach() {
    X.scene.add(this.view.root)
    this.view.root.updateMatrixWorld(true)
    for (const view of this.view.objects.values()) {
      if (view.source.body === 'dynamic') continue
      const body = createBody(X.phys, view, this.moving.has(view.source.id))
      if (body) this.bodies.set(view.source.id, body)
    }
    this.lamps = collectLamps(this.view)
    this.lights = new LightPool(this.view.root, this.lamps)
    const { water } = this.document.look
    // Без своей воды сцена не должна видеть реку и море открытого мира, которые лежат в тех же координатах.
    if (water) this.water = new SceneWaterRuntime(X.scene, water, G().settings.quality)
    else setSceneWater(null)
  }

  /** Всё, что `reset()` игры очищает: предметы, персонажи, точки взаимодействия. */
  populate() {
    for (const view of this.view.objects.values()) {
      const { source } = view
      if (source.body === 'dynamic' && (view.mesh || view.model)) this.addProp(view)
      if (source.kind === 'actor' && !source.hidden) this.spawnActor(source, view)
    }
    this.logic.add(this.document.logic, null)
    for (const item of this.document.objects) if (item.logic?.nodes.length) this.logic.add(item.logic, item.id)
    for (const { objectId, prompt, run } of this.logic.usePrompts()) {
      const view = this.view.objects.get(objectId)
      if (!view) continue
      const box = new THREE.Box3().setFromObject(view.root), local = box.isEmpty() ? new THREE.Vector3() : view.root.worldToLocal(box.getCenter(new THREE.Vector3()))
      const size = box.isEmpty() ? 0.4 : Math.min(3, box.getSize(new THREE.Vector3()).length() / 2), at = new THREE.Vector3()
      addInteract(this.key, { id: `${this.key}:${objectId}:use`, kind: 'scene', radius: Math.max(0.4, size), pos: () => at.copy(local).applyMatrix4(view.root.matrixWorld), prompt: () => (view.root.visible ? prompt : null), act: run })
    }
  }
  private addProp(view: ObjectView) {
    const body = createBody(X.phys, view, false)
    if (!body?.body) return
    const { source, root } = view
    this.view.root.attach(root)
    const p = root.position.clone(), q = root.quaternion.clone()
    const prop: Prop = { id: `${this.key}:${source.id}`, kind: 'scene', mesh: root, body: body.body as Prop['body'], col: body.colliders[0] as Prop['col'], mass: source.mass ?? 10, hp: 1e9, chunk: this.key, prevP: p.clone(), curP: p.clone(), prevQ: q.clone(), curQ: q.clone(), born: X.now, home: [p.x, p.y, p.z] }
    X.phys.owners.get(body.colliders[0].handle)!.ref = prop
    X.props.push(prop)
    this.bodies.set(source.id, body)
  }
  private spawnActor(source: SceneObject, view: ObjectView) {
    const actor = source.actor!, at = view.root.getWorldPosition(new THREE.Vector3()), scale = source.scale[1]
    const ry = (source.rotation[1] * Math.PI) / 180
    const spec: Spec = {
      id: `${this.key}:${source.id}`, k: actor.kind, x: at.x, y: at.y + (actor.kind === 'pickup' ? 0.2 : actor.kind === 'prop' ? 0.5 * scale : 0), z: at.z, name: source.name, ry,
      ...(actor.kind === 'enemy' ? { type: actor.id, scale } : actor.kind === 'npc' ? { npc: actor.id, scale } : actor.kind === 'pickup' ? { item: actor.id, n: 1 } : actor.kind === 'prop' ? { type: actor.id, kind: 'rust', size: scale } : { loot: [['f_ration', 1]], scale }),
    }
    if (actor.kind === 'enemy' || actor.kind === 'npc') { const spawned = actor.kind === 'enemy' ? spawnEnemy(spec, this.key) : spawnNpc(spec, this.key); if (spawned) spawned.yaw = spawned.prevYaw = ry } else spawnSpec(spec, this.key)
  }

  /** Часы идут тем же шагом, что и логика: замедление и пауза не разводят их. */
  private stepClock(dt: number) {
    if (this.timeTrack) { const t = this.timeTrack; t.time += dt; this.hours = t.from + (t.to - t.from) * (t.seconds > 0 ? Math.min(1, t.time / t.seconds) : 1); if (t.time >= t.seconds) this.timeTrack = null }
    else this.hours += (this.document.look.timeSpeed / 60) * dt
    this.hours = ((this.hours % 24) + 24) % 24
    this.clockIn -= dt
    if (this.clockIn <= 0) { this.clockIn = 0.5; useGame.setState({ time: this.hours }) }
  }

  /** Перед шагом игрока: логика, движение объектов и перенос игрока платформой. */
  step(dt: number) {
    this.stepClock(dt)
    this.water?.step(dt)
    this.logic.update(dt)
    if (this.logic.errors.length > this.reported) { for (const error of this.logic.errors.slice(this.reported)) { console.warn('[scene-logic]', error.owner, error.message); G().note(`Логика «${this.view.objects.get(error.owner ?? '')?.source.name ?? 'уровень'}»: ${error.message}`, 'warn') } this.reported = this.logic.errors.length }
    this.findCarrier()
    let moved = false
    for (const motion of this.motions.values()) moved = motion.step(dt) || moved
    if (!moved) return
    this.view.root.updateMatrixWorld(true)
    const position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3()
    for (const id of this.moving) {
      const view = this.view.objects.get(id), body = this.bodies.get(id)?.body
      if (!view) continue
      if (body?.isKinematic()) { view.root.matrixWorld.decompose(position, rotation, scale); body.setNextKinematicTranslation(position); body.setNextKinematicRotation(rotation) }
      const lamp = view.light && this.lamps.find((item) => item.id === id)
      if (lamp) placeLamp(lamp, view)
      if (view.source.sound) this.mix?.move(id, view.root.getWorldPosition(position).toArray())
    }
    if (this.carrier) {
      const view = this.view.objects.get(this.carrier.id)!, feet = X.player.pos.clone()
      const next = feet.clone().applyMatrix4(this.carrier.matrix.invert()).applyMatrix4(view.root.matrixWorld)
      X.player.pos.add(next.sub(feet))
      X.player.vel.y = Math.max(0, X.player.vel.y)
    }
  }
  private findCarrier() {
    this.carrier = null
    if (!this.motions.size || X.player.vel.y > 1) return
    const hit = X.phys.raycast(X.player.pos, DOWN, 1.25, X.player.body, (collider) => X.phys.owners.get(collider.handle)?.kind === 'static')
    const id = hit?.owner?.ref?.scene ? (hit.owner.ref.id as string) : null
    const view = id && this.moving.has(id) ? this.view.objects.get(id) : null
    if (view) this.carrier = { id: id!, matrix: view.root.matrixWorld.clone() }
  }

  /** Вид и звук. Вызывается раз в кадр вместо обновления открытого мира. */
  render(dt: number, paused: boolean) {
    const { look } = this.document
    X.atmo.storm = look.storm
    X.atmo.update(X.camera.position, this.hours, 0, dt)
    applyLook(X.atmo, look, X.renderer)
    this.water?.render(X.camera.position, X.atmo)
    this.lights?.update(paused ? 0 : dt, X.camera.position)
    this.sound(dt)
  }
  private sound(dt: number) {
    if (!audio.ready) return
    if (!this.mixReady) {
      this.mixReady = true
      // Музыка сцены заменяет слои открытого мира: они звучат в других шинах и гасятся здесь.
      for (const gain of Object.values(audio.g)) gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.4)
      audio.music.gain.setTargetAtTime(audio.vol.music, audio.ctx.currentTime, 0.4)
      audio.amb.gain.setTargetAtTime(audio.vol.amb, audio.ctx.currentTime, 0.4)
      this.mix = new SceneMix({ context: audio.ctx, music: audio.music, ambience: audio.amb }, this.document.sound)
      for (const view of this.view.objects.values()) {
        if (view.source.kind !== 'sound' || view.source.hidden) continue
        this.mix.add(view.source, view.root.getWorldPosition(new THREE.Vector3()).toArray())
        const visible = view.root.visible
        const enabled = this.soundEnabled.get(view.source.id) ?? view.source.sound!.enabled
        this.mix.enable(view.source.id, visible && enabled)
      }
      if (this.moodOverride) this.mix.mood(this.moodOverride)
    }
    this.mix?.update(dt, this.document.look.storm)
    const listener = audio.ctx.listener, camera = X.camera, forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), t = audio.ctx.currentTime
    if (!listener.positionX) return
    listener.positionX.setTargetAtTime(camera.position.x, t, 0.02); listener.positionY.setTargetAtTime(camera.position.y, t, 0.02); listener.positionZ.setTargetAtTime(camera.position.z, t, 0.02)
    listener.forwardX.setTargetAtTime(forward.x, t, 0.02); listener.forwardY.setTargetAtTime(forward.y, t, 0.02); listener.forwardZ.setTargetAtTime(forward.z, t, 0.02)
  }

  private motion(id: string): ObjectMotion | null {
    const view = this.view.objects.get(id)
    if (!view || view.source.body === 'dynamic') return null
    let motion = this.motions.get(id)
    if (!motion) this.motions.set(id, (motion = new ObjectMotion(view)))
    return motion
  }
  private host(): LogicHost {
    const at = new THREE.Vector3()
    const lamp = (id: string) => this.lamps.find((item) => item.id === id)
    const glow = (id: string, value: number) => {
      this.glowOverrides.set(id, value)
      for (const slot of this.view.objects.get(id)?.source.slots ?? []) {
        const material = this.view.graphMaterial(slot)
        if (material?.settings?.emissive) material.glow = value
      }
    }
    return {
      playerPosition: () => [X.player.pos.x, X.player.pos.y - 0.9, X.player.pos.z],
      objectPosition: (id) => (this.view.objects.get(id)?.root.getWorldPosition(at).toArray() as GraphVec3 | undefined) ?? null,
      moveObject: (id, offset, seconds, ease) => this.motion(id)?.moveTo(offset, seconds, ease),
      rotateObject: (id, degrees, seconds, ease) => this.motion(id)?.rotateTo(degrees, seconds, ease),
      setVisible: (id, visible) => {
        const view = this.view.objects.get(id)
        if (!view) return
        view.root.visible = visible
        for (const collider of this.bodies.get(id)?.colliders ?? []) collider.setEnabled(visible)
        const light = lamp(id); if (light) light.enabled = visible
        if (view.source.sound) this.mix?.enable(id, visible && (this.soundEnabled.get(id) ?? view.source.sound.enabled))
        this.lights?.invalidate()
      },
      setLight: (id, intensity) => {
        const light = lamp(id)
        if (light) { light.level = intensity; light.enabled = intensity > 0; this.lights?.invalidate() }
        else glow(id, intensity)
      },
      setLightColor: (id, color) => { if (/^#[0-9a-f]{6}$/i.test(color)) { lamp(id)?.color.set(color); this.lights?.invalidate() } },
      impulse: (id, [x, y, z]) => { const body = this.bodies.get(id)?.body; if (body?.isDynamic()) body.applyImpulse({ x, y, z }, true) },
      setSound: (id, on) => { this.soundEnabled.set(id, on); this.mix?.enable(id, on) },
      heal: (amount) => useGame.setState((state) => ({ hp: Math.max(1, Math.min(derived(state.character).hpMax, state.hp + amount)) })),
      damage: (amount) => damagePlayer(Math.max(0, amount), undefined, true),
      teleport: ([x, y, z]) => { const P = X.player; P.pos.set(x, y + 0.95, z); P.prev.copy(P.pos); P.vel.set(0, 0, 0); P.fallV = 0; P.body.setTranslation(P.pos, true); P.body.setNextKinematicTranslation(P.pos) },
      give: (item, count) => { addItem(item, count) },
      hasItem: (item) => hasItem(item),
      setFlag: (name, value) => setFlag(name, value), getFlag: (name) => flag(name) === true,
      message: (text) => G().note(text, 'info'),
      sound: (name) => audio.sfx(name),
      setTime: (hour, seconds) => { const to = ((hour % 24) + 24) % 24; this.timeTrack = { from: this.hours, to: to < this.hours ? to + 24 : to, time: 0, seconds } },
      hour: () => this.hours,
      setWater: (level, seconds) => this.water?.moveTo(level, seconds),
      quest: (id, stage) => { if (id && stage) advanceQuest(id, stage) },
      mood: (name) => { this.moodOverride = name as ScoreMood; this.mix?.mood(this.moodOverride) },
    }
  }

  /** Полный снимок изменяемого состояния сцены: часы, вода, двери, свет, объекты, логика, актёры. */
  saveState(inlineDocument = false): SceneRuntimeSavedState {
    const lampsById = new Map(this.lamps.map((item) => [item.id, item]))
    const objects: Record<string, SceneObjectSavedState> = {}
    const sounds: Record<string, boolean> = {}
    const tmpQuat = new THREE.Quaternion()
    for (const [id, view] of this.view.objects) {
      const { source, root } = view
      const entry: SceneObjectSavedState = {}
      if (root.position.distanceToSquared(new THREE.Vector3(...source.position)) > 1e-6) entry.position = [root.position.x, root.position.y, root.position.z]
      tmpQuat.setFromEuler(new THREE.Euler(source.rotation[0] * Math.PI / 180, source.rotation[1] * Math.PI / 180, source.rotation[2] * Math.PI / 180, 'YXZ'))
      if (1 - Math.abs(root.quaternion.dot(tmpQuat)) > 1e-5) entry.quaternion = [root.quaternion.x, root.quaternion.y, root.quaternion.z, root.quaternion.w]
      if (root.visible !== !source.hidden) entry.visible = root.visible
      const motion = this.motions.get(id)
      if (motion) entry.motion = motion.saveState()
      const lamp = lampsById.get(id)
      if (lamp) {
        const orig = source.light
        const hex = `#${lamp.color.getHexString()}`
        if (!orig || lamp.enabled !== !source.hidden || Math.abs(lamp.level - orig.intensity) > 1e-4 || hex.toLowerCase() !== orig.color.toLowerCase()) {
          entry.lamp = { enabled: lamp.enabled, level: lamp.level, color: hex }
        }
      }
      const glow = this.glowOverrides.get(id)
      if (glow !== undefined) entry.glow = { value: glow }
      const sound = this.soundEnabled.get(id)
      if (sound !== undefined) { entry.soundEnabled = sound; sounds[id] = sound }
      if (Object.keys(entry).length > 0) objects[id] = entry
    }
    const props: Record<string, ScenePropSavedState> = {}
    for (const prop of X.props) {
      if (prop.chunk !== this.key || prop.dead || prop.kind !== 'scene') continue
      const t = prop.body.translation(), r = prop.body.rotation()
      props[prop.id] = { id: prop.id, pos: [t.x, t.y, t.z], rot: [r.x, r.y, r.z, r.w] }
    }
    const actors: Record<string, SceneActorSavedState> = {}
    for (const actor of X.actors) {
      if (actor.chunk !== this.key || actor.dead || (actor.kind !== 'enemy' && actor.kind !== 'npc')) continue
      const prefix = `${this.key}:`
      const objId = actor.id.startsWith(prefix) ? actor.id.slice(prefix.length) : actor.id
      actors[objId] = { kind: actor.kind, hp: actor.hp, pos: [actor.pos.x, actor.pos.y, actor.pos.z], yaw: actor.yaw }
    }
    return {
      version: 1,
      sceneId: this.document.id,
      sceneName: this.document.name,
      hours: this.hours,
      ...(this.water ? { waterLevel: this.water.currentLevel } : {}),
      ...(this.moodOverride ? { mood: this.moodOverride } : {}),
      objects,
      sounds,
      props,
      actors,
      logic: this.logic.saveState(),
      ...(inlineDocument ? { inlineDocument: this.document } : {}),
    }
  }

  /** Восстановление состояния сцены после populate(): event.start не срабатывает повторно. */
  restoreState(saved: SceneRuntimeSavedState): void {
    this.hours = Number.isFinite(saved.hours) ? ((saved.hours % 24) + 24) % 24 : this.document.look.time
    this.timeTrack = null
    this.clockIn = 0
    useGame.setState({ time: this.hours })
    if (saved.waterLevel !== undefined && this.water) this.water.setLevel(saved.waterLevel)
    if (saved.mood) { this.moodOverride = saved.mood; this.mix?.mood(saved.mood) }
    for (const [id, on] of Object.entries(saved.sounds ?? {})) this.soundEnabled.set(id, on)
    const lampsById = new Map(this.lamps.map((item) => [item.id, item]))
    const pos = new THREE.Vector3(), rot = new THREE.Quaternion(), scale = new THREE.Vector3()
    for (const [id, entry] of Object.entries(saved.objects ?? {})) {
      const view = this.view.objects.get(id)
      if (!view) continue
      if (entry.motion) this.motion(id)?.restoreState(entry.motion)
      else {
        if (entry.position) view.root.position.set(...entry.position)
        if (entry.quaternion) view.root.quaternion.set(...entry.quaternion)
      }
      if (entry.visible !== undefined) {
        view.root.visible = entry.visible
        for (const collider of this.bodies.get(id)?.colliders ?? []) collider.setEnabled(entry.visible)
      }
      if (entry.lamp) {
        const lamp = lampsById.get(id)
        if (lamp) {
          lamp.level = entry.lamp.level
          lamp.enabled = entry.visible !== undefined ? entry.visible && entry.lamp.enabled : entry.lamp.enabled
          if (entry.lamp.color && /^#[0-9a-f]{6}$/i.test(entry.lamp.color)) lamp.color.set(entry.lamp.color)
        }
      }
      if (entry.glow && typeof entry.glow.value === 'number') {
        this.glowOverrides.set(id, entry.glow.value)
        for (const slot of view.source.slots ?? []) {
          const material = this.view.graphMaterial(slot)
          if (material?.settings?.emissive) material.glow = entry.glow.value
        }
      }
      if (entry.soundEnabled !== undefined) this.soundEnabled.set(id, entry.soundEnabled)
    }
    this.view.root.updateMatrixWorld(true)
    for (const id of this.moving) {
      const view = this.view.objects.get(id), body = this.bodies.get(id)?.body
      if (!view) continue
      if (body?.isKinematic()) {
        view.root.matrixWorld.decompose(pos, rot, scale)
        body.setTranslation(pos, true); body.setNextKinematicTranslation(pos)
        body.setRotation(rot, true); body.setNextKinematicRotation(rot)
      }
      const lamp = view.light && lampsById.get(id)
      if (lamp) placeLamp(lamp, view)
      if (view.source.sound) this.mix?.move(id, view.root.getWorldPosition(pos).toArray())
    }
    for (const [id, view] of this.view.objects) {
      if (view.source.sound && !view.source.hidden) {
        const enabled = this.soundEnabled.get(id) ?? view.source.sound.enabled
        this.mix?.enable(id, view.root.visible && enabled)
      }
    }
    this.lights?.invalidate()
    // Восстанавливаем положение физических предметов сцены.
    for (const prop of X.props) {
      if (prop.chunk !== this.key || prop.dead || prop.kind !== 'scene') continue
      const savedProp = saved.props?.[prop.id]
      if (!savedProp) continue
      const p = new THREE.Vector3(...savedProp.pos), q = new THREE.Quaternion(...savedProp.rot)
      prop.body.setTranslation(p, true); prop.body.setRotation(q, true)
      prop.body.setLinvel({ x: 0, y: 0, z: 0 }, true); prop.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      prop.prevP.copy(p); prop.curP.copy(p); prop.prevQ.copy(q); prop.curQ.copy(q)
      prop.mesh.position.copy(p); prop.mesh.quaternion.copy(q)
    }
    // Восстанавливаем живых актёров сцены (мёртвые уже отфильтрованы флагами dead:* при spawnEnemy/spawnNpc).
    for (const actor of X.actors) {
      if (actor.chunk !== this.key || actor.dead || (actor.kind !== 'enemy' && actor.kind !== 'npc')) continue
      const prefix = `${this.key}:`
      const objId = actor.id.startsWith(prefix) ? actor.id.slice(prefix.length) : actor.id
      const savedActor = saved.actors?.[objId]
      if (!savedActor) continue
      actor.hp = Math.max(1, Math.min(actor.maxHp, savedActor.hp))
      actor.pos.set(...savedActor.pos)
      actor.prev.copy(actor.pos)
      actor.lastPos.copy(actor.pos)
      actor.yaw = actor.prevYaw = savedActor.yaw
      actor.body.setTranslation({ x: actor.pos.x, y: actor.pos.y + actor.cOff, z: actor.pos.z }, true)
      actor.body.setNextKinematicTranslation({ x: actor.pos.x, y: actor.pos.y + actor.cOff, z: actor.pos.z })
      actor.group.position.copy(actor.pos)
      actor.group.rotation.y = actor.yaw
    }
    this.logic.restoreState(saved.logic)
  }

  stats() { return { objects: this.document.objects.length, batches: this.view.batchCount, lamps: this.lamps.length, activeLights: this.lights?.size ?? 0, bakes: this.baker.bakes, bodies: this.bodies.size, errors: [...this.view.errors.entries()], logicErrors: this.logic.errors } }
  position(id: string): Vec3 | null { return (this.view.objects.get(id)?.root.getWorldPosition(new THREE.Vector3()).toArray() as Vec3 | undefined) ?? null }

  dispose() {
    this.mix?.dispose()
    this.lights?.dispose()
    this.water?.dispose()
    setSceneWater(undefined)
    for (const prop of X.props.filter((item) => item.chunk === this.key)) removeProp(prop)
    despawnChunk(this.key)
    X.interactables = X.interactables.filter((item) => item.chunk !== this.key)
    for (const { body, view } of this.bodies.values()) if (body && view.source.body !== 'dynamic') X.phys.removeBody(body)
    this.bodies.clear()
    this.view.dispose()
    this.baker.dispose()
    X.renderer.toneMappingExposure = 1.15
  }
}
