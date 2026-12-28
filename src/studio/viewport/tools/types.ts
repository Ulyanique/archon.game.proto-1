import type * as THREE from 'three'
import type { SceneView } from '../../../engine/scene/view'
import type { Picker } from '../picker'

export interface ToolContext { picker: Picker; view: SceneView; overlay: THREE.Scene; camera: THREE.PerspectiveCamera; canvas: HTMLElement; invalidate(): void }
/** Инструмент получает события указателя, пока он активен; состояние сцены меняет только командами. */
export interface ViewportTool {
  hint: string
  move(event: PointerEvent): void
  down(event: PointerEvent): void
  up(event: PointerEvent): void
  /** @returns обработано ли нажатие. */
  key?(event: KeyboardEvent): boolean
  cancel(): void
}
