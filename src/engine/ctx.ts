// Общий контекст движка: сцена, физика, списки сущностей
import * as THREE from 'three'
import type { Physics } from './physics'
import type { World, Atmosphere, MegaManager } from './world'
import type { Actor } from './actors'
import type { RigidBody, Collider, KinematicCharacterController } from '@dimforge/rapier3d-compat'

export interface Prop {
  id: string; kind: string; mesh: THREE.Object3D; body: RigidBody; col: Collider; mass: number; hp: number; chunk?: string
  prevP: THREE.Vector3; curP: THREE.Vector3; prevQ: THREE.Quaternion; curQ: THREE.Quaternion
  fuse?: number; explosive?: boolean; held?: boolean; pickup?: { item: string; n: number; quest?: string }; dead?: boolean
  corpse?: { loot: [string, number][]; name: string; looted: boolean; born: number }; born: number; home: [number, number, number]; moved?: boolean
}
export interface Interactable { id: string; pos: () => THREE.Vector3; radius: number; prompt: () => string | null; act: () => void; chunk?: string; kind: string; secret?: boolean }
export interface Projectile {
  mesh: THREE.Mesh; pos: THREE.Vector3; prev: THREE.Vector3; vel: THREE.Vector3; dmg: number; owner: 'player' | 'enemy' | 'companion'
  gravity: boolean; life: number; src?: Actor; weapon?: string; mass: number; partMul: number; kind: 'bullet' | 'bolt'; aimedPart?: string; sneak?: boolean
}
export interface PlayerState {
  pos: THREE.Vector3; prev: THREE.Vector3; vel: THREE.Vector3; yaw: number; pitch: number; grounded: boolean; crouch: boolean; sprint: boolean
  body: RigidBody; col: Collider; aiming: boolean; fireCd: number; reload: number; reloadTotal: number; jam: boolean; held: Prop | null
  dead: boolean; speedMul: number; recoil: number; lastHurt: number; swap: number; swing: number; breath: boolean; moving: boolean; stepDist: number
  legT: number; armT: number; regenT: number; invuln: number; fallV: number; lift: any; flash: boolean; blind: number
}
export interface Ctx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; phys: Physics; world: World; atmo: Atmosphere; mega: MegaManager
  props: Prop[]; actors: Actor[]; interactables: Interactable[]; projectiles: Projectile[]
  ts: number; now: number; player: PlayerState; ctrl: KinematicCharacterController
  noises: { pos: THREE.Vector3; radius: number; t: number }[]
  propMods: Record<string, [number, number, number]>
  fxLights: { l: THREE.PointLight; t: number; max: number; i: number }[]
  fxMeshes: { m: THREE.Mesh; t: number; life: number; vel: THREE.Vector3; kind: string }[]
  raidAlarm: number
  /** отдельная камера для оружия в руках: узкий FOV, чтобы модель не растягивалась */
  vmCam?: THREE.PerspectiveCamera
  lifts: any[]
  doors: any[]
}
export const X = {} as Ctx

export const V3 = THREE.Vector3
export function makeNoise(pos: THREE.Vector3, radius: number) { X.noises.push({ pos: pos.clone(), radius, t: X.now }) }

export function flashLight(pos: THREE.Vector3, color: number, intensity: number, life: number) {
  let f = X.fxLights.find((q) => q.t <= 0)
  if (!f) f = X.fxLights.reduce((a, b) => (a.t < b.t ? a : b))
  f.l.position.copy(pos); f.l.color.setHex(color); f.l.intensity = intensity; f.t = life; f.max = life; f.i = intensity
}
const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06)
export function sparks(pos: THREE.Vector3, normal: THREE.Vector3, color = 0xffc070, n = 5, speed = 4) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color, fog: true }))
    m.position.copy(pos)
    const v = new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.6, (Math.random() - 0.5) * speed).addScaledVector(normal, speed * 0.5)
    X.scene.add(m); X.fxMeshes.push({ m, t: 0, life: 0.3 + Math.random() * 0.25, vel: v, kind: 'spark' })
    if (X.fxMeshes.length > 140) { const o = X.fxMeshes.shift()!; X.scene.remove(o.m); (o.m.material as THREE.Material).dispose() }
  }
}
export function updateFx(dt: number) {
  for (const f of X.fxLights) { if (f.t > 0) { f.t -= dt; f.l.intensity = Math.max(0, (f.t / f.max)) * f.i } else f.l.intensity = 0 }
  for (let i = X.fxMeshes.length - 1; i >= 0; i--) {
    const o = X.fxMeshes[i]; o.t += dt
    if (o.kind === 'spark') { o.vel.y -= 9.8 * dt; o.m.position.addScaledVector(o.vel, dt); (o.m.material as THREE.MeshBasicMaterial).opacity = 1 - o.t / o.life }
    else if (o.kind === 'blast') { const k = o.t / o.life; o.m.scale.setScalar(1 + k * 6); (o.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.6 }
    if (o.t >= o.life) { X.scene.remove(o.m); (o.m.material as THREE.Material).dispose(); X.fxMeshes.splice(i, 1) }
  }
}
