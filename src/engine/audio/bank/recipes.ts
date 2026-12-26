import type { Random, Wave } from '../synth/dsp'
import { explosion, impact, IMPACTS, step, STEPS } from '../synth/contact'
import { bed, BEDS, call, CALLS } from '../synth/nature'
import { discharge, droneShot, dryFire, flyby, gunshot, reload, swing } from '../synth/weapons'

export interface SoundRecipe { /** Сколько разных исполнений: повтор слышен на третьем одинаковом выстреле. */ variants: number; make: (random: Random) => Wave }
const each = <T extends string>(names: readonly T[], prefix: string, variants: number, make: (name: T, random: Random) => Wave) =>
  names.map((name) => [`${prefix}:${name}`, { variants, make: (random: Random) => make(name, random) }] as const)

/** Порядок — это очередь подготовки: сначала то, что прозвучит в первую минуту. */
export const SOUND_RECIPES: ReadonlyMap<string, SoundRecipe> = new Map<string, SoundRecipe>([
  ...each(STEPS, 'step', 5, step),
  ...each(['pistol', 'auto', 'rifle', 'shotgun', 'sniper'], 'shot', 3, gunshot),
  ['shot:melee', { variants: 3, make: swing }],
  ['shot:energy', { variants: 3, make: discharge }],
  ['shot:drone', { variants: 3, make: droneShot }],
  ...each(IMPACTS, 'impact', 4, impact),
  ['gun:reload', { variants: 2, make: reload }],
  ['gun:dry', { variants: 2, make: dryFire }],
  ['gun:flyby', { variants: 4, make: flyby }],
  ['explosion', { variants: 2, make: explosion }],
  ...each(BEDS, 'bed', 1, bed),
  ...each(CALLS, 'call', 2, call),
])
