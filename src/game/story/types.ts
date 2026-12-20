import type { SkillId, SpecialKey } from '../rules'

export type Eff =
  | { t: 'flag'; k: string; v?: any }
  | { t: 'give'; id: string; n?: number }
  | { t: 'take'; id: string; n?: number }
  | { t: 'money'; n: number }
  | { t: 'xp'; n: number }
  | { t: 'rep'; f: string; n: number }
  | { t: 'quest'; id: string; stage: string }
  | { t: 'done'; id: string; outcome: string }
  | { t: 'approval'; n: number }
  | { t: 'recruit' }
  | { t: 'dismiss' }
  | { t: 'shop'; id: string }
  | { t: 'msg'; text: string }
  | { t: 'lore'; id: string }
  | { t: 'hostile'; npc: string }
  | { t: 'power'; v: number }
  | { t: 'econ'; res: string; n: number }
  | { t: 'heal' }
  | { t: 'terminal'; id: string }
  | { t: 'secret' }
  | { t: 'peace' }

export interface Cond {
  flag?: string
  not?: string
  skill?: [SkillId, number]
  sp?: [SpecialKey, number]
  item?: string
  noItem?: string
  perk?: string
  rep?: [string, number]
  bg?: string
  q?: [string, string]
  money?: number
  companion?: boolean
  noCompanion?: boolean
}

export interface Choice {
  text: string
  if?: Cond
  check?: { skill: SkillId; diff: number; id: string }
  next?: string
  partial?: string
  fail?: string
  eff?: Eff[]
  effPartial?: Eff[]
  effFail?: Eff[]
  once?: string
  cls?: 'speech' | 'tech' | 'threat' | 'lie' | 'bribe'
  end?: boolean
}

export interface DNode {
  t: string | (() => string)
  c: Choice[]
  eff?: Eff[]
  who?: string
}

export interface Dialogue {
  entry: () => string
  nodes: Record<string, DNode>
}

/** Serializable branching dialogue authored in a level document. */
export interface AuthoredDialogueChoice {
  text: string
  next?: string
  partial?: string
  fail?: string
  end?: boolean
  requiresFlag?: string
  requiresItem?: string
  requiresSkill?: { skill: SkillId; level: number }
  requiresQuest?: { id: string; stage: string }
  requiresMoney?: number
  check?: { skill: SkillId; difficulty: number; id: string }
  effects?: Eff[]
  partialEffects?: Eff[]
  failEffects?: Eff[]
  setFlag?: string
}

export interface AuthoredDialogueNode {
  text: string
  speaker?: string
  choices: AuthoredDialogueChoice[]
}

export interface AuthoredDialogue {
  entry: string
  nodes: Record<string, AuthoredDialogueNode>
}

export type NpcPoint = [number, number] | [number, number, number]

// ───────────────────────────── NPC ─────────────────────────────
export interface NpcDef {
  id: string
  name: string
  role: string
  faction: string
  color: string
  skin: string
  robot?: boolean
  bio: string
  post: NpcPoint
  home: NpcPoint
  social?: NpcPoint
  hp: number
  goods?: string
  loot?: [string, number][]
  scale?: number
}

// ───────────────────────────── Квесты ─────────────────────────────
export interface QuestDef {
  title: string
  cat: string
  desc: string
  stages: Record<string, string>
  marker?: (stage: string) => [number, number] | null
  outcomes?: Record<string, string>
}

// ───────────────────────────── Терминалы ─────────────────────────────
export interface TermEntry {
  id: string
  title: string
  body: string
  need?: [SkillId, number]
  eff?: Eff[]
  locked?: string
}

export interface TermAction {
  label: string
  if?: Cond
  eff: Eff[]
  msg?: string
  check?: { skill: SkillId; diff: number; id: string }
}

export interface TermDef {
  /** Paper uses the shared accessible reader, not a powered CRT presentation. */
  medium?: 'paper'
  title: string
  hack?: number
  header: string
  entries: TermEntry[]
  actions?: TermAction[]
}
