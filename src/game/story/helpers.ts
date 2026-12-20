import { G } from '../store'
import { type Choice, type Dialogue, type DNode, type Eff, type NpcDef, type TermAction, type TermDef, type TermEntry } from './types'

export const f = (k: string) => G().flags[k]

export const qs = (id: string) => G().quests[id]

export const nm = () => G().character.name

export const N = (t: string | (() => string), c: Choice[], eff?: Eff[], who?: string): DNode => ({ t, c, eff, who })

export const C = (text: string, next?: string, extra: Partial<Choice> = {}): Choice => ({ text, next, ...extra })

export const END = (text = 'Мне пора.', extra: Partial<Choice> = {}): Choice => ({ text, end: true, ...extra })

export const np = (n: NpcDef) => n

// ───────────────────────────── Диалоги ─────────────────────────────
export const power = (v: number): Eff => ({ t: 'power', v })

export const rumor = (who: string, lines: string[], eff?: Eff[]): Dialogue => ({
  entry: () => 'a',
  nodes: { a: N(() => lines[(Math.floor(G().time / 3) + who.length) % lines.length], [END('Спасибо.', { eff })], undefined, who) },
})

export const T = (title: string, header: string, entries: TermEntry[], actions?: TermAction[], hack?: number): TermDef => ({
  title,
  header,
  entries,
  actions,
  hack,
})

export const TE = (id: string, title: string, body: string, extra: Partial<TermEntry> = {}): TermEntry => ({ id, title, body, ...extra })
