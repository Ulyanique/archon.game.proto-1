// Автомат состояний анимации: считает целевой клип, вес перехода и позу.
// Отдельно от рендера, чтобы логику можно было тестировать без WebGL
// и позже заменить процедурные клипы на glTF-анимации с тем же интерфейсом.

export type AnimClip = 'idle' | 'walk' | 'run' | 'aim' | 'fire' | 'reload' | 'hit' | 'death'

export interface AnimInput {
  /** горизонтальная скорость, м/с */
  speed: number
  /** оружие поднято (бой, прицеливание, компаньон в готовности) */
  aimed: boolean
  /** выстрел в этом кадре */
  firing: boolean
  /** идёт перезарядка */
  reloading: boolean
  /** получен урон (секунды с последнего попадания) */
  sinceHit: number
  dead: boolean
  downed: boolean
}

export interface Pose {
  /** амплитуда шага: -1..1 по фазе, умножается на размах ног */
  legSwing: number
  armSwing: number
  /** наклон корпуса вперёд, радианы */
  lean: number
  /** вертикальное покачивание, метры */
  bob: number
  /** прогресс перезарядки 0..1 (для опускания оружия) */
  reload: number
  /** отдача 0..1 */
  recoil: number
  /** сгиб колена 0..1 (0 — прямая нога) */
  knee: number
  /** боковой крен корпуса, радианы */
  roll: number
}
