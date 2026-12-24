import type * as THREE from 'three'
import type { MatId } from '../materials'
import type { Land } from '../lands'

export interface Part { mat: MatId; geometry: THREE.BufferGeometry }
/** Невидимая коробка столкновений в осях предмета. */
export interface Solid { x: number; y: number; z: number; sx: number; sy: number; sz: number; rx: number; ry: number; rz: number; mat: MatId }
export interface LandmarkModel { parts: Part[]; solids: Solid[]; stash?: readonly [number, number, number] }
export interface LandmarkRecipe {
  lands: readonly Land[]
  /** Радиус пятна: на нём проверяется уклон и отступ от чужих мест. */
  radius: number
  /** Название в тайнике. */
  stash: string
  /** Насколько основание уходит в землю и ложится ли предмет по склону. */
  sink?: number
  /** Наибольший перепад высоты на пятне, доля радиуса. */
  slope?: number
  build(kit: import('./kit').Kit, random: () => number): void
}
