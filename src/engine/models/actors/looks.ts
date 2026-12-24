import type { Outfit } from './parts/clothing'
import type { Headgear } from './parts/face'

/** Внешность: всё, что не задано, выпадает по имени и остаётся за персонажем навсегда. */
export interface ActorLook {
  woman?: boolean
  hair?: string
  /** 0 — короткая стрижка, больше 0,75 — хвост. */
  volume?: number
  /** 0 — гладко выбрит, от 0,6 усы, от 0,65 борода. */
  beard?: number
  /** Полнота: −1…1. */
  build?: number
  gear?: Headgear
  /** Пола ниже пояса, метры. */
  hem?: number
  scarf?: boolean
  pack?: Outfit['pack']
  armour?: Outfit['armour']
}
/** Именные жители: облик подобран по их роли и описанию в `src/game/story/npcs`. */
export const NPC_LOOKS: Readonly<Record<string, ActorLook>> = {
  bollard: { gear: 'cap', beard: 0.62, build: 0.7, armour: 'vest', pack: 'none', scarf: false, hem: 0.08, hair: '#6f6a62' },
  crowe: { gear: 'none', beard: 0.15, build: -0.3, volume: 0.35, hem: 0.3, pack: 'none', scarf: false, hair: '#8b867d' },
  dash: { gear: 'fur', beard: 0.85, build: 0.3, hem: 0.14, pack: 'rucksack', scarf: true, hair: '#3b2a1e' },
  ivonne: { woman: true, gear: 'none', volume: 0.9, build: -0.6, hem: 0.36, pack: 'none', scarf: false, hair: '#7a5636' },
  kira: { woman: true, gear: 'none', volume: 1, build: -0.4, hem: 0.12, pack: 'satchel', scarf: true, hair: '#1f1a1a' },
  mama: { woman: true, gear: 'beanie', build: 1, hem: 0.32, pack: 'satchel', scarf: true, hair: '#3a261c' },
  marta: { woman: true, gear: 'none', volume: 0.8, build: 0.4, hem: 0.26, pack: 'none', scarf: true, hair: '#77706a' },
  max: { gear: 'fur', beard: 0.95, build: 0.1, hem: 0.18, pack: 'satchel', scarf: false, hair: '#5e3f26' },
  nails: { gear: 'none', beard: 0.62, build: -0.5, volume: 0.95, hem: 0.1, armour: 'vest', pack: 'none', hair: '#241b16' },
  nul: { gear: 'hood', beard: 1, build: -0.7, hem: 0.4, pack: 'none', scarf: false, hair: '#6b655c' },
  oskar: { gear: 'cap', beard: 0.63, build: 1, hem: 0.18, pack: 'satchel', scarf: true, hair: '#4a3524' },
  ruth: { woman: true, gear: 'beanie', build: -0.5, hem: 0.34, pack: 'none', scarf: true, hair: '#a7a198' },
  talia: { woman: true, gear: 'none', volume: 0.9, build: -0.1, hem: 0.08, pack: 'none', scarf: false, hair: '#7c4526' },
  tim: { gear: 'beanie', beard: 0.4, build: 0.6, hem: 0.08, pack: 'none', scarf: false, hair: '#5b4026' },
  yan: { gear: 'cap', beard: 0.5, build: 0, hem: 0.1, pack: 'satchel', scarf: false, hair: '#4f3b2a' },
}
