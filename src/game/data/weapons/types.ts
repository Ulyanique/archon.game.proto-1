import type { SkillId } from '../../rules'
export interface WeaponDef {
  id: string
  name: string
  type: 'pistol' | 'auto' | 'shotgun' | 'rifle' | 'sniper' | 'energy' | 'melee' | 'throw'
  dmg: number
  pellets: number
  rpm: number
  mag: number
  ammo: string | null
  spread: number
  vel: number
  ap: number
  reload: number
  range: number
  zoom: number
  auto: boolean
  recoil: number
  noise: number
  skill: SkillId
  mass: number
  color: string
  len: number
  tracer: string
  gravity: boolean
}
