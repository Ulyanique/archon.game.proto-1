// side_mine добавляет 84 состояния; 23 последующие трассы меняются из-за noteId и состава markers:order.
// Без определения side_mine все прежние хеши воспроизведены точно (дифференциальная проверка).
// Эталон f8349a4: опыт, навыки, перки и жизненный цикл квестов до переноса.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { PERKS, SKILLS, xpForLevel, type Character } from '../src/game/rules'
import { QUESTS } from '../src/game/story'
import { G, newCharacter, useGame } from '../src/game/store'
import type { GameState } from '../src/game/store/types'
import * as progression from '../src/game/logic/progression'
import * as quests from '../src/game/logic/quests'
import { applyEffects } from '../src/game/logic/effects'
import * as facade from '../src/game/logic'
import { bus } from '../src/game/logic/bus'

const result: Record<string, string> = {}
const exact = (v: unknown): unknown => {
  if (v === undefined) return ['undefined']
  if (typeof v === 'number' && !Number.isFinite(v)) return ['number', String(v)]
  if (Array.isArray(v)) return Array.from(v, exact)
  if (v && typeof v === 'object') return Object.entries(v).map(([k, value]) => [k, exact(value)])
  return v
}
const record = (key: string, value: unknown) => {
  assert.ok(!(key in result), key)
  result[key] = createHash('sha256')
    .update(JSON.stringify(exact(value)))
    .digest('hex')
}
const keys = [
  'character',
  'hp',
  'stamina',
  'ap',
  'hunger',
  'thirst',
  'rad',
  'bleeding',
  'infection',
  'inventory',
  'equipped',
  'quick',
  'lore',
  'notes',
  'log',
  'cond',
  'money',
  'flags',
  'stats',
  'companion',
  'quests',
  'economy',
  'rep',
] as const
const state = (s = G()) => Object.fromEntries(keys.map((k) => [k, s[k]]))
let calls: unknown[] = [],
  tracing = false
const timeout = globalThis.setTimeout,
  random = Math.random
// Таймеры notes не исполняются; фиксируем их регистрацию в правильном месте трассы.
globalThis.setTimeout = ((...args: Parameters<typeof setTimeout>) => {
  if (tracing) calls.push(['timeout', args[1]])
  return 0
}) as unknown as typeof setTimeout
Math.random = () => {
  if (tracing) calls.push(['random'])
  return 0.37
}
const unsubscribe = useGame.subscribe((s, old) => {
  if (tracing) calls.push(['set', keys.filter((k) => s[k] !== old[k]), state(s)])
})
const originalEmit = bus.emit
bus.emit = (name, ...args) => {
  if (tracing) calls.push(['event', name, ...args, state()])
  originalEmit(name, ...args)
}
const reset = (patch: Partial<GameState> = {}) => {
  tracing = false
  useGame.setState({
    character: newCharacter(),
    hp: 20,
    stamina: 15,
    ap: 4,
    hunger: 65,
    thirst: 70,
    rad: 55,
    bleeding: true,
    infection: true,
    inventory: {},
    equipped: { weapon: 'fists', armor: null },
    quick: Array(8).fill(null),
    lore: [],
    notes: [],
    log: [],
    cond: {},
    time: 9.5,
    quests: {},
    economy: {},
    rep: { settlers: 0 },
    money: 100,
    flags: {},
    stats: { kills: 0, peaceful: 0, secrets: 0 },
    companion: { id: 'kira', active: false, approval: 0, waiting: false, present: false },
    tactical: false,
    ...patch,
  })
  calls = []
}
const run = (key: string, action: () => unknown) => {
  const before = state()
  calls = []
  tracing = true
  let returned: unknown
  try {
    returned = action()
  } catch (e) {
    returned = { error: (e as Error).name, message: (e as Error).message }
  }
  tracing = false
  record(key, { before, returned, calls, state: state() })
}
const character = (patch: Partial<Character> = {}) => ({ ...newCharacter(), ...patch })
try {
  for (const k of ['gainXp', 'nextLevelXp', 'spendSkill', 'perkAvailable', 'takePerk', 'hasPerk'] as const) assert.strictEqual(progression[k], facade[k])
  for (const k of ['advanceQuest', 'completeQuest', 'questMarkers'] as const) assert.strictEqual(quests[k], facade[k])
  const catalog = JSON.stringify({ PERKS, SKILLS, QUESTS })
  for (const level of [1, 2, 5, 19, 20])
    for (const xp of [xpForLevel(level - 1), xpForLevel(level) - 1])
      for (const n of [-1, 0, 0.49, 0.5, 1, 63, 64, 1000, Infinity, NaN])
        for (const silent of [false, true]) {
          reset({ character: character({ level, xp, skillPoints: 3, perkPoints: 1 }), hp: 10 })
          run(`xp:${level}:${xp}:${n}:${silent}`, () => progression.gainXp(n, silent))
        }
  for (let level = 1; level <= 20; level++) {
    reset({ character: character({ level, xp: xpForLevel(level) - 1 }), hp: 999 })
    run(`xp-boundary:${level}`, () => progression.gainXp(1))
    run(`xp-next:${level}`, () => progression.nextLevelXp())
  }
  for (const skill of SKILLS)
    for (const points of [0, 1, 4])
      for (const invested of [0, 60, 100])
        for (const tagged of [false, true]) {
          reset({ character: character({ skillPoints: points, invested: { [skill.id]: invested }, tagged: tagged ? [skill.id] : [] }) })
          run(`skill:${skill.id}:${points}:${invested}:${tagged}`, () => progression.spendSkill(skill.id))
        }
  for (const p of PERKS)
    for (const profile of ['base', 'ready', 'taken', 'low-level', 'low-special', 'low-skill', 'no-points']) {
      const ch = character({
        level: 20,
        perkPoints: 2,
        invested: Object.fromEntries(SKILLS.map((s) => [s.id, 100])),
        special: { S: 10, P: 10, E: 10, C: 10, I: 10, A: 10, L: 10 },
      })
      if (profile === 'base') Object.assign(ch, newCharacter())
      if (profile === 'taken') ch.perks = [p.id]
      if (profile === 'low-level') ch.level = p.level - 1
      if (profile === 'low-special' && p.special) ch.special[p.special[0]] = p.special[1] - 1
      if (profile === 'low-skill') {
        ch.invested = {}
        ch.special = { S: 1, P: 1, E: 1, C: 1, I: 1, A: 1, L: 1 }
      }
      if (profile === 'no-points') ch.perkPoints = 0
      reset({ character: ch })
      run(`perk-status:${p.id}:${profile}`, () => ({ status: progression.perkAvailable(p), has: progression.hasPerk(p.id) }))
      run(`perk-take:${p.id}:${profile}`, () => {
        progression.takePerk(p.id)
        return progression.hasPerk(p.id)
      })
      run(`perk-repeat:${p.id}:${profile}`, () => progression.takePerk(p.id))
    }
  reset()
  run('perk:unknown', () => progression.takePerk('unknown'))
  for (const [id, def] of Object.entries(QUESTS)) {
    const stages = [...Object.keys(def.stages), 'unknown']
    for (const stage of stages)
      for (const previous of [undefined, ...Object.keys(def.stages), 'unknown'])
        for (const status of ['active', 'done', 'failed'] as const) {
          reset({ quests: previous === undefined ? {} : { [id]: { stage: previous, status, log: ['old'] } } })
          run(`advance:${id}:${stage}:${previous}:${status}`, () => {
            quests.advanceQuest(id, stage)
            return quests.questMarkers()
          })
        }
    for (const outcome of new Set([...Object.keys(def.outcomes ?? {}), 'unknown', 'smash']))
      for (const status of ['absent', 'active', 'done', 'failed'])
        for (const approval of [undefined, 0, -55, 99]) {
          reset({
            quests: status === 'absent' ? {} : { [id]: { stage: stages[0], status: status as 'active' | 'done' | 'failed', outcome, log: ['old'] } },
            companion: { ...G().companion, active: approval !== undefined, present: approval !== undefined, approval: approval ?? 0 },
            character: character({ xp: 63 }),
          })
          run(`complete:${id}:${outcome}:${status}:${approval}`, () => {
            quests.completeQuest(id, outcome)
            return quests.questMarkers()
          })
        }
  }
  for (const from of Object.keys(QUESTS.main_power.outcomes!))
    for (const to of Object.keys(QUESTS.main_power.outcomes!)) {
      reset({
        quests: { main_power: { stage: 'inside', status: 'done', outcome: from, log: ['previous'] } },
        companion: { ...G().companion, active: true, present: true, approval: -55 },
      })
      run(`main-recomplete:${from}:${to}`, () => {
        quests.completeQuest('main_power', to)
        quests.completeQuest('main_power', to)
      })
    }
  reset()
  run('advance:unknown', () => quests.advanceQuest('unknown', 'go'))
  run('complete:unknown', () => quests.completeQuest('unknown', 'smash'))
  reset({
    quests: Object.fromEntries(
      Object.entries(QUESTS)
        .reverse()
        .map(([id, def]) => [id, { stage: Object.keys(def.stages)[0], status: 'active', log: [] }]),
    ),
  })
  run('markers:order', () => quests.questMarkers())
  reset({ quests: { unknown: { stage: 'go', status: 'active', log: [] } } })
  run('markers:unknown', () => quests.questMarkers())
  reset({ companion: { ...G().companion, active: true, present: true, approval: -55 } })
  run('effects:quest-and-progression', () =>
    applyEffects([
      { t: 'quest', id: 'main_power', stage: 'search' },
      { t: 'quest', id: 'main_power', stage: 'found' },
      { t: 'done', id: 'main_power', outcome: 'partial' },
      { t: 'done', id: 'main_power', outcome: 'hidden' },
      { t: 'xp', n: 150 },
      { t: 'quest', id: 'side_package', stage: 'go' },
      { t: 'done', id: 'side_package', outcome: 'max' },
    ]),
  )
  // Синхронный слушатель видит прежний character на levelup, но уже записанный квест на quest.
  reset({ character: character({ xp: 63 }) })
  const off = bus.on('levelup', () => {
    calls.push(['listener', state()])
    useGame.setState({ hp: G().hp + 1 })
  })
  try {
    run('event:reentrant-levelup', () => progression.gainXp(1000))
  } finally {
    off()
  }
  assert.equal(JSON.stringify({ PERKS, SKILLS, QUESTS }), catalog)
  const fixture = new URL('./fixtures/progression-quests.json', import.meta.url)
  if (process.env.RECORD_PROGRESSION_QUESTS === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')))
  console.log(`PROGRESSION QUESTS OK: ${Object.keys(result).length} точных контрактов XP, навыков, перков, квестов, наград, маркеров и событий f8349a4`)
} finally {
  tracing = false
  unsubscribe()
  bus.emit = originalEmit
  globalThis.setTimeout = timeout
  Math.random = random
}
