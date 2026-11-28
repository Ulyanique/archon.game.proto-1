export type EnemyKind = 'human' | 'robot' | 'beast' | 'drone' | 'turret'

/** силуэт для модели: 'swarm' — низкий многолапый зверь, 'keeper' — тяжёлый шагоход */
export type EnemyBuild = 'swarm' | 'heavy'

export interface EnemyDef {
  id: string
  name: string
  hp: number
  dr: number
  speed: number
  kind: EnemyKind
  faction: string
  weapon: { dmg: number; rpm: number; range: number; vel: number; spread: number; pellets?: number; color: string; melee?: boolean }
  xp: number
  loot: [string, number, number][]
  scale?: number
  color: string
  accent: string
  hover?: number
  machine: boolean
  build?: EnemyBuild
}
