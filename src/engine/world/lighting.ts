import * as THREE from 'three'

export type LampKind = 'hub' | 'amber' | 'red' | 'green' | 'white'

export interface LampInfo {
  x: number
  y: number
  z: number
  kind: LampKind
  indoor?: boolean
  source?: 'screen' | 'fire' | 'task'
  intensity?: number
  distance?: number
  color?: number
  /** Explicit independent supply; absent circuits fail closed. */
  circuit?: string
}

export const lampMats: Record<LampKind, THREE.MeshStandardMaterial> = {
  white: new THREE.MeshStandardMaterial({ color: '#fff0da', emissive: '#ffe6c5', emissiveIntensity: 1.6 }),
  hub: new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffb860', emissiveIntensity: 2 }),
  amber: new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9a3a', emissiveIntensity: 2 }),
  red: new THREE.MeshStandardMaterial({ color: '#ff8a7a', emissive: '#ff2a1a', emissiveIntensity: 2 }),
  green: new THREE.MeshStandardMaterial({ color: '#a0ffc0', emissive: '#4aff8a', emissiveIntensity: 1.6 }),
}

export const lampColor: Record<LampKind, number> = { hub: 0xffb860, amber: 0xff9a3a, red: 0xff2a1a, green: 0x4aff8a, white: 0xffead2 }

// Отдельный материал аварийного питания: наружные фонари могут мигать,
// но их общий материал не должен гасить потолочную панель внутри здания.
export const indoorHubMat = lampMats.hub.clone()

indoorHubMat.name = 'indoor-hub'

/**
 * Комнатная лампа: накаливание, а не янтарный фонарь двора в 60 единиц и на 30 метров.
 * У точечных ламп нет теней, поэтому сильная лампа этажом ниже красила бы потолок этажом выше.
 */
export const HOME_LAMP: Pick<LampInfo, 'color' | 'intensity' | 'distance'> = { color: 0xffe6cb, intensity: 13, distance: 11 }
/** Вид ламп отдельной цепи. */
export const circuitLook: Record<string, Pick<LampInfo, 'color' | 'intensity' | 'distance'>> = { 'home:lights': HOME_LAMP }

export function lampEnabled(
  l: Pick<LampInfo, 'kind' | 'indoor' | 'circuit'>,
  power: number,
  circuits: Record<string, boolean> = {},
): boolean {
  if (l.circuit && !circuits[l.circuit]) return false
  return !!l.indoor || l.kind !== 'hub' || power > 0.04
}

export function lampIntensity(
  l: Pick<LampInfo, 'kind' | 'indoor' | 'intensity' | 'source'>,
  power: number,
  flick: number,
  time: number,
): number {
  if (l.intensity !== undefined)
    return l.intensity * (l.source === 'fire' ? 0.9 + Math.sin(time * 11) * 0.07 + Math.sin(time * 23.7) * 0.03 : 1)
  if (l.kind === 'hub') return l.indoor ? 55 : 130 * power * flick
  if (l.kind === 'white') return 42
  if (l.kind === 'amber') return 60
  if (l.kind === 'red') return 18 + 18 * Math.max(0, Math.sin(time * 3))
  return 30
}

/** В помещении рабочая лампа получает слот раньше далёкого уличного фонаря.
 *  Это приоритет ограниченного пула, не замена окклюзии/теней. */
export function lampPriority(l: LampInfo & { d: number }, indoor: boolean): number {
  // С улицы комнатную лампу видно только через окно, а стен у ячейки пула нет: фонари важнее.
  if (!indoor && l.indoor) return l.d + 40
  return l.d - (indoor && l.indoor ? 4 : 0) - (l.source === 'task' ? 10 : 0) + (indoor && !l.indoor ? 16 : 0)
}
