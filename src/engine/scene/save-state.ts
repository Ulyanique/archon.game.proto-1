import type { GraphValue } from '../graph/types'
import type { LogicSavedState } from '../logic/vm'
import type { SceneDocument, Vec3 } from './types'

export const SCENE_PUBLIC_SLOTS = ['auto', 'slot1', 'slot2', 'slot3'] as const
export type ScenePublicSlot = (typeof SCENE_PUBLIC_SLOTS)[number]

export interface MotionTrackSavedState {
  from: Vec3
  to: Vec3
  time: number
  seconds: number
  ease: boolean
}

export interface MotionSavedState {
  offset: Vec3
  angle: Vec3
  move: MotionTrackSavedState | null
  spin: MotionTrackSavedState | null
}

export interface SceneLampSavedState {
  enabled: boolean
  level: number
  color?: string
}

export interface SceneObjectSavedState {
  position?: Vec3
  quaternion?: [number, number, number, number]
  visible?: boolean
  motion?: MotionSavedState
  lamp?: SceneLampSavedState
  glow?: Record<string, number>
  soundEnabled?: boolean
}

export interface ScenePropSavedState {
  id: string
  pos: Vec3
  rot: [number, number, number, number]
}

export interface SceneActorSavedState {
  kind: 'enemy' | 'npc'
  hp: number
  pos: Vec3
  yaw: number
}

export interface SceneRuntimeSavedState {
  version: 1
  sceneId: string
  sceneName: string
  hours: number
  waterLevel?: number
  mood?: SceneDocument['sound']['mood']
  objects: Record<string, SceneObjectSavedState>
  sounds: Record<string, boolean>
  props: Record<string, ScenePropSavedState>
  actors: Record<string, SceneActorSavedState>
  logic: LogicSavedState
  /** Встроенная копия сцены используется только если документ недоступен в projectStorage. */
  inlineDocument?: SceneDocument
}

export interface SceneSessionFactory {
  loadDocument(id: string): Promise<SceneDocument | null>
  loadModel: (asset: string) => Promise<import('three').Object3D>
  createRuntime(document: SceneDocument): import('./runtime').SceneRuntime
}

export interface SceneRecoveryMarker {
  sceneId: string
  sceneName?: string
}

const SCENE_SLOT_RE = /^scene:([A-Za-z0-9_.-]{1,80}):(auto|slot[1-3]|recovery)$/
const SCENE_RECOVERY_KEY = 'archon.scene.recovery.v1'

export function normalizeSceneId(id: string): string {
  const cleaned = id.trim().replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 80)
  return cleaned || 'scene'
}

export function sceneSlotKey(sceneId: string, slot: string): string {
  return `scene:${normalizeSceneId(sceneId)}:${slot}`
}

export function sceneRecoverySlotKey(sceneId: string): string {
  return sceneSlotKey(sceneId, 'recovery')
}

export function parseSceneSlotKey(slot: string): { sceneId: string; slot: string } | null {
  const match = SCENE_SLOT_RE.exec(slot)
  return match ? { sceneId: match[1]!, slot: match[2]! } : null
}

function storage(): Storage | undefined {
  try {
    return typeof globalThis !== 'undefined' ? (globalThis.localStorage as Storage | undefined) : undefined
  } catch {
    return undefined
  }
}

export function setSceneRecoveryActive(sceneId: string, sceneName?: string): void {
  const s = storage()
  if (!s) return
  const payload: SceneRecoveryMarker = { sceneId: normalizeSceneId(sceneId), ...(sceneName ? { sceneName } : {}) }
  s.setItem(SCENE_RECOVERY_KEY, JSON.stringify(payload))
}

export function getSceneRecoveryActive(): SceneRecoveryMarker | null {
  const s = storage()
  if (!s) return null
  try {
    const raw = s.getItem(SCENE_RECOVERY_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SceneRecoveryMarker>
    if (typeof parsed?.sceneId !== 'string' || !parsed.sceneId.trim()) return null
    return {
      sceneId: normalizeSceneId(parsed.sceneId),
      ...(typeof parsed.sceneName === 'string' && parsed.sceneName.trim() ? { sceneName: parsed.sceneName.trim() } : {}),
    }
  } catch {
    return null
  }
}

export function isSceneRecoveryActive(): boolean {
  return getSceneRecoveryActive() !== null
}

export function clearSceneRecoveryActive(): void {
  storage()?.removeItem(SCENE_RECOVERY_KEY)
}

const isVec3 = (v: unknown): v is Vec3 => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n))
const isQuat = (v: unknown): v is [number, number, number, number] => Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === 'number' && Number.isFinite(n))
const isGraphValue = (v: unknown): v is GraphValue =>
  typeof v === 'number' ? Number.isFinite(v) : typeof v === 'boolean' || typeof v === 'string' || isVec3(v)

function isTrack(v: unknown): boolean {
  if (v === null) return true
  if (!v || typeof v !== 'object') return false
  const t = v as Record<string, unknown>
  return isVec3(t.from) && isVec3(t.to) && typeof t.time === 'number' && Number.isFinite(t.time) && typeof t.seconds === 'number' && Number.isFinite(t.seconds) && typeof t.ease === 'boolean'
}

function isLogicSavedState(v: unknown): v is LogicSavedState {
  if (!v || typeof v !== 'object') return false
  const l = v as Record<string, unknown>
  if (typeof l.started !== 'boolean' || typeof l.time !== 'number' || !Number.isFinite(l.time)) return false
  if (l.lastHour !== undefined && (typeof l.lastHour !== 'number' || !Number.isFinite(l.lastHour))) return false
  if (!l.variables || typeof l.variables !== 'object') return false
  if (!Object.values(l.variables as Record<string, unknown>).every(isGraphValue)) return false
  if (!Array.isArray(l.instances)) return false
  return l.instances.every((inst) => {
    if (!inst || typeof inst !== 'object') return false
    const i = inst as Record<string, unknown>
    if (i.owner !== null && typeof i.owner !== 'string') return false
    if (!i.state || typeof i.state !== 'object' || !Object.values(i.state as Record<string, unknown>).every((n) => typeof n === 'number' && Number.isFinite(n))) return false
    if (!i.outputs || typeof i.outputs !== 'object' || !Object.values(i.outputs as Record<string, unknown>).every(isGraphValue)) return false
    return true
  })
}

export function isValidSceneSaveState(value: unknown): value is SceneRuntimeSavedState {
  if (!value || typeof value !== 'object') return false
  const s = value as Record<string, unknown>
  if (s.version !== 1 || typeof s.sceneId !== 'string' || !s.sceneId.trim() || typeof s.sceneName !== 'string') return false
  if (typeof s.hours !== 'number' || !Number.isFinite(s.hours)) return false
  if (s.waterLevel !== undefined && (typeof s.waterLevel !== 'number' || !Number.isFinite(s.waterLevel))) return false
  if (!s.objects || typeof s.objects !== 'object' || Array.isArray(s.objects)) return false
  if (!s.sounds || typeof s.sounds !== 'object' || Array.isArray(s.sounds)) return false
  if (!s.props || typeof s.props !== 'object' || Array.isArray(s.props)) return false
  if (!s.actors || typeof s.actors !== 'object' || Array.isArray(s.actors)) return false
  if (!isLogicSavedState(s.logic)) return false
  for (const raw of Object.values(s.objects as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object') return false
    const o = raw as Record<string, unknown>
    if (o.position !== undefined && !isVec3(o.position)) return false
    if (o.quaternion !== undefined && !isQuat(o.quaternion)) return false
    if (o.visible !== undefined && typeof o.visible !== 'boolean') return false
    if (o.soundEnabled !== undefined && typeof o.soundEnabled !== 'boolean') return false
    if (o.motion !== undefined) {
      if (!o.motion || typeof o.motion !== 'object') return false
      const m = o.motion as Record<string, unknown>
      if (!isVec3(m.offset) || !isVec3(m.angle) || !isTrack(m.move) || !isTrack(m.spin)) return false
    }
    if (o.lamp !== undefined) {
      if (!o.lamp || typeof o.lamp !== 'object') return false
      const l = o.lamp as Record<string, unknown>
      if (typeof l.enabled !== 'boolean' || typeof l.level !== 'number' || !Number.isFinite(l.level)) return false
      if (l.color !== undefined && typeof l.color !== 'string') return false
    }
    if (o.glow !== undefined) {
      if (!o.glow || typeof o.glow !== 'object') return false
      if (!Object.values(o.glow as Record<string, unknown>).every((n) => typeof n === 'number' && Number.isFinite(n))) return false
    }
  }
  for (const raw of Object.values(s.props as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object') return false
    const p = raw as Record<string, unknown>
    if (typeof p.id !== 'string' || !isVec3(p.pos) || !isQuat(p.rot)) return false
  }
  for (const raw of Object.values(s.actors as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object') return false
    const a = raw as Record<string, unknown>
    if (a.kind !== 'enemy' && a.kind !== 'npc') return false
    if (typeof a.hp !== 'number' || !Number.isFinite(a.hp) || !isVec3(a.pos) || typeof a.yaw !== 'number' || !Number.isFinite(a.yaw)) return false
  }
  return true
}
