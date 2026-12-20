// Эталон 5747f9a: время, выживание, экономика, шестичасовые события и рецидив света.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { G, newCharacter, useGame } from '../src/game/store'
import type { GameState } from '../src/game/store/types'
import * as time from '../src/game/logic/time'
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
  'time',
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
    economy: { energy: 0.25, food: -0.3, water: 0.1, metal: 0.4, electronics: -0.2, medical: 0.3 },
    settings: { ...G().settings, survival: 1 },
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
try {
  assert.strictEqual(time.advanceTime, facade.advanceTime)
  record('news', time.NEWS)
  for (const start of [-6.001, -0.001, 0, 5.999, 6, 23.999, 24])
    for (const dt of [-6, -0.001, 0, 0.001, 0.25, 6, 24, NaN])
      for (const survival of [0, 1, 2] as const)
        for (const survivor of [false, true])
          for (const power of [0.3, 0.6, 0.600001]) {
            reset({
              time: start,
              character: { ...newCharacter(), perks: survivor ? ['survivor'] : [] },
              settings: { ...G().settings, survival },
              flags: { power, power_lie: true, 'shop:oskar': { w_pistol: 1 }, 'shop:mama': { m_stim: 2 }, 'cash:oskar': 17 },
            })
            run(`advance:${start}:${dt}:${survival}:${survivor}:${power}`, () => time.advanceTime(dt))
          }
  for (let b = -40; b <= 160; b++)
    for (const lie of [false, true]) {
      reset({ flags: { power_lie: lie, 'shop:oskar': { a_9mm: 20 }, 'shop:mama': { m_stim: 2 }, 'cash:oskar': 99 } })
      run(`block:${b}:${lie}`, () => time.worldEvents(b - 1, b))
    }
  for (const [b0, b1] of [
    [0, 0],
    [2, 1],
    [0, 1],
    [0, 16],
    [-8, 8],
    [3.5, 8.5],
    [NaN, 9],
    [0, NaN],
  ]) {
    reset({ flags: { power_lie: true } })
    run(`range:${b0}:${b1}`, () => time.worldEvents(b0, b1))
  }
  for (const rel of [undefined, 0, 5.999, 6, 6.001, -1, NaN])
    for (const outcome of [undefined, 'partial', 'hidden', 'deal'])
      for (const known of [false, true]) {
        reset({
          time: 5.5,
          flags: { power: 0.7, power_relapse: rel, power_fixed: true, knows_archive: known },
          quests: outcome === undefined ? {} : { main_power: { stage: 'inside', status: 'done', outcome, log: ['old'] } },
        })
        run(`relapse:${rel}:${outcome}:${known}`, () => {
          time.advanceTime(0.5)
          time.advanceTime(0.001)
        })
      }
  for (const economy of [{}, { energy: 0.3 }, { food: -0.4, metal: 1.2, custom: -3, electronics: 0 }, { energy: NaN, water: Infinity }] as Record<
    string,
    number
  >[]) {
    reset({ economy, hunger: 99.99, thirst: 99.99, flags: { power: 1 } })
    run(`economy:${Object.keys(economy).join(',')}`, () => time.advanceTime(3))
  }
  reset({ flags: { power_lie: true, power: 0.7 }, hunger: 0, thirst: 0 })
  run('sequence:day', () => {
    for (let i = 0; i < 96; i++) time.advanceTime(0.25)
  })
  // Свежий G() после подписчика setter: расписание рецидива меняется синхронно.
  reset({ time: 5.5, flags: { power: 0.7 } })
  let armed = false
  const off = useGame.subscribe((s, old) => {
    if (tracing && !armed && s.time !== old.time) {
      armed = true
      useGame.setState({
        flags: { ...s.flags, power_relapse: 5.9 },
        quests: { main_power: { status: 'done', stage: 'inside', outcome: 'partial', log: ['listener'] } },
      })
    }
  })
  try {
    run('listener:relapse', () => time.advanceTime(0.5))
  } finally {
    off()
  }
  const original = time.NEWS[0]
  const firstNews = Array.from({ length: 100 }, (_, b) => b).find((b) => Math.abs((Math.sin(b * 12.9898) * 43758.5453) % 1) < 0.05)!
  try {
    time.NEWS[0] = 'QA: изменяемая общая лента'
    reset()
    run('news:shared', () => time.worldEvents(firstNews - 1, firstNews))
  } finally {
    time.NEWS[0] = original
  }
  const fixture = new URL('./fixtures/time-runtime.json', import.meta.url)
  if (process.env.RECORD_TIME === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')))
  console.log(`TIME RUNTIME OK: ${Object.keys(result).length} точных контрактов времени, выживания, экономики, событий и рецидива света 5747f9a`)
} finally {
  tracing = false
  unsubscribe()
  bus.emit = originalEmit
  globalThis.setTimeout = timeout
  Math.random = random
}
