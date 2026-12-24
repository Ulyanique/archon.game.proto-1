import { coastX, SEA_LEVEL, waterShape } from '../geography/region'
import { createWaveField, openWater, updateWaves, waveHeight } from './waves'

/** Вода авторской сцены: уровень и волнение задаёт документ, дно находит физика. */
export interface SceneWaterBody {
  level: number
  /** Высота дна под точкой или null, если воды здесь нет. */
  bottom(x: number, z: number): number | null
}

/** Откуда идёт морская зыбь. Бури приходят с запада, поэтому в шторм волна бежит навстречу ветру с суши. */
export const WIND_ANGLE = 2.72

/** Единственное состояние волн. Физический шаг его пересчитывает, шейдер читает тот же массив. */
export const waves = createWaveField()
let body: SceneWaterBody | null | undefined
let force = 0
/** Свои часы: волны идут от шага физики и не зависят от того, заведены ли часы мира. */
let clock = 0

/** undefined — открытый мир с рекой и морем, null — авторская сцена без воды. */
export function setSceneWater(next: SceneWaterBody | null | undefined) { body = next }
export const sceneWater = () => body

/** Море разгоняется и успокаивается постепенно, а не вместе с порывом ветра. */
export function stepWaves(dt: number, target: number, scale = 1) {
  clock += dt
  force += (target - force) * Math.min(1, dt * 0.06)
  updateWaves(waves, clock, force, WIND_ANGLE, scale)
}
/** Мгновенная установка: загрузка, начало сцены, проверка. */
export function settleWaves(seconds: number, target: number, scale = 1) {
  clock = seconds
  force = target
  updateWaves(waves, clock, force, WIND_ANGLE, scale)
}

/** Отклонение от среднего уровня. Река не волнуется: её уровень задаёт течение. */
export function waveOffset(x: number, z: number) {
  if (body === null) return 0
  if (body) return waveHeight(waves, x, z)
  const shore = x - coastX(z)
  if (shore <= 0 || waterShape(x, z)?.level !== SEA_LEVEL) return 0
  return waveHeight(waves, x, z, openWater(shore))
}
