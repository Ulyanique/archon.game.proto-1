import { hashStr, mulberry } from '../noise'
import { Kit } from './kit'
import { dud, pylon } from './recipes/craters'
import { hangar, tanker } from './recipes/dunes'
import { dish } from './recipes/mast'
import { arch, hoodoos } from './recipes/rock'
import { barge, pier } from './recipes/salt'
import { busStop, crash, windpump } from './recipes/steppe'
import { loggers, watchtower } from './recipes/wood'
import type { LandmarkModel, LandmarkRecipe } from './types'

export const LANDMARKS = { hoodoos, arch, barge, pier, hangar, tanker, dud, pylon, watchtower, loggers, windpump, busStop, crash, dish } as const satisfies Record<string, LandmarkRecipe>
export type LandmarkKind = keyof typeof LANDMARKS
export const LANDMARK_VARIANTS = 3

const models = new Map<string, LandmarkModel>()
/** Модель варианта собирается один раз на игру; чанк берёт копию геометрии со своим местом. */
export function landmarkModel(kind: LandmarkKind, variant: number): LandmarkModel {
  const key = `${kind}:${variant}`, known = models.get(key)
  if (known) return known
  const kit = new Kit()
  LANDMARKS[kind].build(kit, mulberry(hashStr(key)))
  models.set(key, kit)
  return kit
}
