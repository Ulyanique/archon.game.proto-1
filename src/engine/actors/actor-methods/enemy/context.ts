import type * as THREE from 'three'
import type { EnemyDef } from '../../../../game/data'
import type { G } from '../../../../game/store'
import type { PlayerState } from '../../../ctx'

// Все значения захвачены после perceive, до выбора состояния; это не новый store/actor.
export interface EnemyContext {
  P: PlayerState
  g: ReturnType<typeof G>
  def: EnemyDef
  weapon: EnemyDef['weapon']
  fly: boolean
  hostile: boolean
  speed: number
  toLast: THREE.Vector3 | null
}
