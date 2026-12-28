import type { Collider, KinematicCharacterController, RigidBody } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import type { FarTerrain } from '../world/far-terrain'
import type { GroundCover } from '../world/ground-cover/cover'
import type { Actor } from '../actors'
import type { Physics } from '../physics'
import type { Atmosphere, MegaManager, World } from '../world'
import type { LightBudget } from '../world/light-budget'
import type { CaveLayer } from '../volume/world-caves'
import type { CsmSun } from '../shadow-csm'

export interface Prop {
  id: string
  kind: string
  mesh: THREE.Object3D
  body: RigidBody
  col: Collider
  mass: number
  hp: number
  destructible?: boolean
  chunk?: string
  prevP: THREE.Vector3
  curP: THREE.Vector3
  prevQ: THREE.Quaternion
  curQ: THREE.Quaternion
  fuse?: number
  explosive?: boolean
  held?: boolean
  pickup?: { item: string; n: number; quest?: string }
  dead?: boolean
  corpse?: { loot: [string, number][]; name: string; looted: boolean; born: number }
  born: number
  home: [number, number, number]
  moved?: boolean
}

export interface Interactable {
  id: string
  pos: () => THREE.Vector3
  radius: number
  prompt: () => string | null
  act: () => void
  chunk?: string
  kind: string
  secret?: boolean
}

export interface Projectile {
  mesh: THREE.Mesh
  pos: THREE.Vector3
  prev: THREE.Vector3
  vel: THREE.Vector3
  dmg: number
  owner: 'player' | 'enemy' | 'companion'
  gravity: boolean
  life: number
  src?: Actor
  weapon?: string
  mass: number
  partMul: number
  kind: 'bullet' | 'bolt'
  aimedPart?: string
  sneak?: boolean
}

export interface PlayerState {
  pos: THREE.Vector3
  prev: THREE.Vector3
  vel: THREE.Vector3
  yaw: number
  pitch: number
  grounded: boolean
  lean: number
  crouch: boolean
  sprint: boolean
  body: RigidBody
  col: Collider
  aiming: boolean
  fireCd: number
  reload: number
  reloadTotal: number
  jam: boolean
  held: Prop | null
  dead: boolean
  speedMul: number
  recoil: number
  lastHurt: number
  swap: number
  swing: number
  breath: boolean
  moving: boolean
  stepDist: number
  legT: number
  armT: number
  regenT: number
  invuln: number
  swimming: boolean
  air: number
  drownT: number
  fallV: number
  jumpCoyoteTime: number
  jumpBufferTime: number
  lift: any
  flash: boolean
  blind: number
}

export interface Ctx {
  /** Пул светильников помещений. Нет в тестах без рендера. */
  lightBudget?: LightBudget
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  phys: Physics
  world: World
  atmo: Atmosphere
  mega: MegaManager
  /** Рельеф за краем загруженных чанков. */
  far?: FarTerrain
  /** Трава, камни и сучья вокруг игрока. */
  cover?: GroundCover
  /** Объёмные пещеры за флагом `?volumeCaves=1`; без флага отсутствуют. */
  caves?: CaveLayer | null
  /** Каскадные тени за флагом `?csm=1`; без флага null, тени ведёт Atmosphere как раньше. */
  csmSun?: CsmSun | null
  props: Prop[]
  actors: Actor[]
  interactables: Interactable[]
  projectiles: Projectile[]
  ts: number
  now: number
  player: PlayerState
  ctrl: KinematicCharacterController
  noises: { pos: THREE.Vector3; radius: number; t: number }[]
  propMods: Record<string, [number, number, number]>
  fxLights: { l: THREE.PointLight; t: number; max: number; i: number }[]
  fxMeshes: { m: THREE.Mesh; t: number; life: number; vel: THREE.Vector3; kind: string; pooled?: boolean }[]
  raidAlarm: number
  /** отдельная камера для оружия в руках: узкий FOV, чтобы модель не растягивалась */
  vmCam?: THREE.PerspectiveCamera
  lifts: any[]
  doors: any[]
}
