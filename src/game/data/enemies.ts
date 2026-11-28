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

export const ENEMIES: Record<string, EnemyDef> = {
  raider: {
    id: 'raider',
    name: 'Крыса коллектора',
    hp: 70,
    dr: 1,
    speed: 3.6,
    kind: 'human',
    faction: 'raiders',
    weapon: { dmg: 12, rpm: 260, range: 35, vel: 300, spread: 4, color: '#ffcf80' },
    xp: 40,
    machine: false,
    color: '#5a4a3c',
    accent: '#8a5a3a',
    loot: [
      ['a_9mm', 6, 18],
      ['f_ration', 0, 1],
      ['c_scrap', 1, 3],
      ['m_bandage', 0, 1],
    ],
  },
  raider_heavy: {
    id: 'raider_heavy',
    name: 'Громила-вымогатель',
    hp: 150,
    dr: 4,
    speed: 2.8,
    kind: 'human',
    faction: 'raiders',
    weapon: { dmg: 8, rpm: 90, range: 22, vel: 260, spread: 7, pellets: 7, color: '#ffb060' },
    xp: 80,
    scale: 1.12,
    machine: false,
    color: '#3c3430',
    accent: '#7a3a2a',
    loot: [
      ['a_12g', 4, 10],
      ['m_stim', 0, 1],
      ['c_powder', 1, 3],
    ],
  },
  sentry: {
    id: 'sentry',
    name: 'Дозорный дрон',
    hp: 45,
    dr: 2,
    speed: 4.6,
    kind: 'drone',
    faction: 'machines',
    weapon: { dmg: 9, rpm: 300, range: 38, vel: 90, spread: 2.5, color: '#ff5a3a' },
    xp: 50,
    hover: 2.6,
    machine: true,
    color: '#33383c',
    accent: '#ff4a2a',
    loot: [
      ['c_circuit', 1, 3],
      ['c_scrap', 1, 2],
      ['a_cell', 0, 1],
    ],
  },
  walker: {
    id: 'walker',
    name: 'Страж-ходок',
    hp: 190,
    dr: 6,
    speed: 3.1,
    kind: 'robot',
    faction: 'machines',
    weapon: { dmg: 20, rpm: 150, range: 45, vel: 110, spread: 1.6, color: '#ff8a3a' },
    xp: 120,
    scale: 1.2,
    machine: true,
    color: '#3c4044',
    accent: '#ff8a1a',
    loot: [
      ['c_circuit', 2, 5],
      ['e_battery', 0, 1],
      ['c_scrap', 3, 6],
      ['a_cell', 1, 3],
    ],
  },
  turret: {
    id: 'turret',
    name: 'Автотурель',
    hp: 100,
    dr: 5,
    speed: 0,
    kind: 'turret',
    faction: 'machines',
    weapon: { dmg: 11, rpm: 420, range: 50, vel: 120, spread: 2, color: '#ff4a2a' },
    xp: 70,
    machine: true,
    color: '#34383a',
    accent: '#ff3a1a',
    loot: [
      ['c_circuit', 1, 3],
      ['a_cell', 0, 2],
    ],
  },
  sniper_cult: {
    id: 'sniper_cult',
    name: 'Снайпер-культист',
    hp: 60,
    dr: 2,
    speed: 3.2,
    kind: 'human',
    faction: 'raiders',
    weapon: { dmg: 34, rpm: 40, range: 120, vel: 900, spread: 0.6, color: '#ffe0a8' },
    xp: 110,
    scale: 1,
    machine: false,
    color: '#4a4436',
    accent: '#b03a2a',
    loot: [
      ['a_762', 4, 10],
      ['e_scope', 0, 1],
      ['m_bandage', 0, 1],
    ],
  },
  swarm: {
    id: 'swarm',
    name: 'Роевик',
    hp: 55,
    dr: 1,
    speed: 5.4,
    kind: 'beast',
    faction: 'machines',
    weapon: { dmg: 9, rpm: 160, range: 2.2, vel: 0, spread: 0, color: '#fff', melee: true },
    xp: 60,
    scale: 0.8,
    machine: false,
    build: 'swarm',
    color: '#3a4a3c',
    accent: '#8aff4a',
    loot: [
      ['c_chem', 1, 3],
      ['c_resin', 0, 2],
    ],
  },
  keeper: {
    id: 'keeper',
    name: 'Шагоход-«Хранитель»',
    hp: 320,
    dr: 9,
    speed: 2.2,
    kind: 'robot',
    faction: 'machines',
    weapon: { dmg: 26, rpm: 110, range: 52, vel: 130, spread: 2.4, color: '#ff9a3a' },
    xp: 260,
    scale: 1.35,
    machine: true,
    build: 'heavy',
    color: '#3a3e42',
    accent: '#ffa020',
    loot: [
      ['c_circuit', 3, 6],
      ['e_battery', 1, 2],
      ['doc_keeper_log', 0, 1],
      ['c_scrap', 4, 8],
    ],
  },
  echo: {
    id: 'echo',
    name: 'Мутант-«Эхо»',
    hp: 210,
    dr: 4,
    speed: 3.0,
    kind: 'human',
    faction: 'raiders',
    weapon: { dmg: 20, rpm: 48, range: 18, vel: 220, spread: 9, pellets: 3, color: '#c08aff' },
    xp: 190,
    scale: 1.18,
    machine: false,
    color: '#4a3c52',
    accent: '#a06ad0',
    loot: [
      ['c_resin', 1, 3],
      ['m_antidote', 0, 1],
      ['c_chem', 1, 3],
    ],
  },
  hound: {
    id: 'hound',
    name: 'Лабораторный гончак',
    hp: 85,
    dr: 0,
    speed: 6.4,
    kind: 'beast',
    faction: 'raiders',
    weapon: { dmg: 14, rpm: 100, range: 2.1, vel: 0, spread: 0, color: '#fff', melee: true },
    xp: 55,
    scale: 0.9,
    machine: false,
    color: '#3a4636',
    accent: '#a8ff7a',
    loot: [['c_chem', 1, 3]],
  },
}
