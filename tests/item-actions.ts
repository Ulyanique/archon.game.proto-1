// Эталон 51dd391: действия с предметами и мастерская до переноса реализаций.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { ITEMS, RECIPES } from '../src/game/data'
import { G, newCharacter, useGame } from '../src/game/store'
import type { GameState } from '../src/game/store/types'
import * as items from '../src/game/logic/items'
import * as crafting from '../src/game/logic/crafting'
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
const offs = ['equip', 'companionHeal', 'sfx', 'drop', 'levelup'].map((name) =>
  bus.on(name, (...args) => {
    if (tracing) calls.push([name, ...args, state()])
  }),
)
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
const ids = [...Object.keys(ITEMS), 'unknown']
try {
  for (const k of ['useItem', 'equipWeapon', 'dropItem', 'assignQuick'] as const) assert.strictEqual(items[k], facade[k])
  for (const k of ['recipeStatus', 'craft', 'scrapItem'] as const) assert.strictEqual(crafting[k], facade[k])
  const catalog = JSON.stringify({ ITEMS, RECIPES })
  for (const id of ids) {
    for (const profile of ['absent', 'base', 'medic', 'capped', 'tactical', 'empty-ap']) {
      reset({ inventory: profile === 'absent' ? {} : { [id]: 2 }, equipped: { weapon: 'w_shotgun', armor: null } })
      if (profile === 'medic')
        useGame.setState({ character: { ...G().character, invested: { medicine: 80 }, perks: ['fieldmedic'] }, companion: { ...G().companion, active: true } })
      if (profile === 'capped') useGame.setState({ hp: 999, stamina: 999, hunger: 0, thirst: 0, rad: 0, bleeding: false, infection: false })
      if (profile === 'tactical' || profile === 'empty-ap') useGame.setState({ tactical: true, ap: profile === 'empty-ap' ? 0 : 1 })
      run(`use:${id}:${profile}`, () => items.useItem(id))
    }
    for (const n of [undefined, 0, -1, 0.5, 1, 9, NaN, Infinity]) {
      reset({ inventory: { [id]: 2 }, equipped: { weapon: id, armor: id }, quick: [id, null, null, null, null, null, null, null] })
      run(`drop:${id}:${String(n)}`, () => items.dropItem(id, n))
    }
    for (const amount of [0, 1, 2]) {
      reset({ inventory: { [id]: amount }, equipped: { weapon: id, armor: id }, quick: [id, null, null, null, null, null, null, null] })
      run(`scrap:${id}:${amount}`, () => crafting.scrapItem(id))
    }
    for (const mode of ['absent', 'same', 'base', 'tactical', 'no-ap', 'from-fists']) {
      reset({
        inventory: mode === 'absent' ? {} : { [id]: 1 },
        equipped: { weapon: mode === 'same' ? id : mode === 'from-fists' ? 'fists' : 'w_shotgun', armor: null },
        tactical: ['tactical', 'no-ap', 'from-fists'].includes(mode),
        ap: mode === 'no-ap' || mode === 'from-fists' ? 0 : 1,
      })
      run(`equip:${id}:${mode}`, () => items.equipWeapon(id))
    }
  }
  for (const slot of [-1, 0, 3, 7, 8, 12])
    for (const id of [null, 'w_pistol', 'm_stim', 'unknown']) {
      reset({ quick: ['w_pistol', null, 'm_stim', null, null, null, null, null] })
      run(`quick:${slot}:${id}`, () => items.assignQuick(slot, id))
    }
  // fists не входит в каталог ITEMS, но разрешён как специальная экипировка.
  for (const ap of [0, 1]) {
    reset({ tactical: true, ap, equipped: { weapon: 'w_pistol', armor: null } })
    run(`fists:${ap}`, () => items.equipWeapon('fists'))
  }
  for (const r of RECIPES)
    for (const profile of ['empty', 'ready', 'engineer', 'no-blueprint', 'no-perk', 'low-skill', 'missing-first', 'missing-last', 'full-quick', 'levelup']) {
      const inventory = Object.fromEntries(Object.keys(ITEMS).map((id) => [id, 100]))
      const ch = {
        ...newCharacter(),
        invested: Object.fromEntries(['engineering', 'electronics', 'medicine', 'science', 'lockpick'].map((id) => [id, 100])),
        perks: ['engineer'],
      }
      if (profile === 'empty') {
        for (const id of Object.keys(inventory)) delete inventory[id]
        ch.invested = {}
        ch.perks = []
      }
      if (profile === 'ready' || profile === 'no-perk') ch.perks = []
      if (profile === 'no-blueprint' && r.req) delete inventory[r.req]
      if (profile === 'low-skill') ch.invested = {}
      const needs = Object.keys(r.needs)
      if (profile === 'missing-first') inventory[needs[0]] = r.needs[needs[0]] - 1
      if (profile === 'missing-last') inventory[needs.at(-1)!] = r.needs[needs.at(-1)!] - 1
      if (profile === 'levelup') ch.xp = 999
      reset({ inventory, character: ch, quick: profile === 'full-quick' ? Array(8).fill('w_pistol') : Array(8).fill(null) })
      run(`status:${r.id}:${profile}`, () => crafting.recipeStatus(r))
      run(`craft:${r.id}:${profile}`, () => crafting.craft(r.id))
    }
  reset()
  run('craft:unknown', () => crafting.craft('unknown'))
  reset({
    inventory: { m_stim: 2, w_pistol: 1, c_scrap: 10, c_powder: 10, doc_recipe_ammo: 1 },
    character: { ...newCharacter(), invested: { engineering: 60 } },
  })
  run('sequence', () => {
    items.useItem('m_stim')
    items.useItem('w_pistol')
    items.assignQuick(7, 'w_pistol')
    crafting.craft('r_9mm')
    crafting.scrapItem('w_pistol')
    items.dropItem('m_stim')
  })
  assert.equal(JSON.stringify({ ITEMS, RECIPES }), catalog, 'Каталоги не должны изменяться')
  const fixture = new URL('./fixtures/item-actions.json', import.meta.url)
  if (process.env.RECORD_ITEM_ACTIONS === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')))
  console.log(
    `ITEM ACTIONS OK: ${Object.keys(result).length} точных контрактов использования, экипировки, выбрасывания, quick, рецептов, крафта и разборки 51dd391`,
  )
} finally {
  tracing = false
  unsubscribe()
  for (const off of offs) off()
  globalThis.setTimeout = timeout
  Math.random = random
}
