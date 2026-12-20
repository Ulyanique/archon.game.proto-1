import { type Character } from './character'

export interface Derived {
  hpMax: number
  staminaMax: number
  carry: number
  apMax: number
  speed: number
  critChance: number
  radResist: number
  skillPointsPerLevel: number
  perception: number
}

export function derived(ch: Character): Derived {
  const s = ch.special
  return {
    hpMax: 60 + s.E * 10 + ch.level * 5,
    staminaMax: 70 + s.E * 8,
    carry: 40 + s.S * 10,
    apMax: 5 + Math.floor(s.A / 2) + (ch.perks.includes('quick') ? 3 : 0),
    speed: 0.9 + s.A * 0.03,
    critChance: 0.02 + s.L * 0.012,
    radResist: Math.min(0.9, s.E * 0.05 + (ch.perks.includes('survivor') ? 0.4 : 0)),
    skillPointsPerLevel: 5 + s.I,
    perception: s.P,
  }
}
