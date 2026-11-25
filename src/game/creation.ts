// Общие данные предпросмотра и реального старта: не держать две версии экипировки.
import { ARCHETYPES, type Character } from './rules'

export function startingKit(ch: Pick<Character, 'archetype' | 'background'>) {
  const backgrounds: Record<string, [string, number][]> = {
    courier: [['ar_coat', 1], ['d_water', 2]], technician: [['t_toolkit', 1], ['c_circuit', 3]],
    deserter: [['w_smg', 1], ['a_9mm', 30], ['ar_jumpsuit', 1]], sleeper: [['t_scanner', 1], ['m_antibio', 1]],
  }
  const archetypes: Record<string, [string, number][]> = {
    tech: [['t_hackkit', 1]], diplomat: [], fighter: [['w_shotgun', 1], ['a_12g', 12], ['m_stim', 1]], shadow: [['t_lockpick', 2]], custom: [],
  }
  const inventory: Record<string, number> = { w_crowbar: 1, w_pistol: 1, a_9mm: 24, m_stim: 2, m_bandage: 2, f_ration: 2, d_water: 2, ar_jumpsuit: 1, g_frag: 1 }
  for (const [id, n] of [...(backgrounds[ch.background] ?? []), ...(archetypes[ch.archetype] ?? [])]) inventory[id] = (inventory[id] ?? 0) + n
  return {
    inventory,
    equipped: { weapon: 'w_pistol', armor: inventory.ar_coat ? 'ar_coat' : 'ar_jumpsuit' },
    money: 140 + (ch.background === 'courier' ? 60 : 0) + (ch.archetype === 'diplomat' ? 120 : 0),
  }
}

export function withArchetype(ch: Character, id: string): Character {
  const arc = ARCHETYPES.find((a) => a.id === id)
  return arc ? { ...ch, archetype: arc.id, special: { ...arc.special }, tagged: [...arc.tagged] } : ch
}

export const creationPoints = (ch: Character) => 40 - Object.values(ch.special).reduce((a, b) => a + b, 0)
export function canCreate(ch: Character): boolean {
  return ARCHETYPES.some((a) => a.id === ch.archetype)
    && Object.values(ch.special).every((n) => Number.isInteger(n) && n >= 1 && n <= 10)
    && (ch.archetype !== 'custom' || creationPoints(ch) === 0)
    && ch.tagged.length <= 3 && new Set(ch.tagged).size === ch.tagged.length
}
