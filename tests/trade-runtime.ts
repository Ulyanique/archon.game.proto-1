// Эталон a2f6e94: данные и порядок побочных эффектов торговли до переноса.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { ITEMS } from '../src/game/data'
import { G, newCharacter, useGame } from '../src/game/store'
import { SHOPS } from '../src/game/story'
import * as trade from '../src/game/logic/trade'
import * as facade from '../src/game/logic'
import { bus } from '../src/game/logic/bus'
import type { GameState } from '../src/game/store/types'
const result: Record<string, string> = {}
const exact = (v: unknown): unknown => {
  if (v === undefined) return ['undefined']
  if (typeof v === 'number' && !Number.isFinite(v)) return ['number', String(v)]
  if (Array.isArray(v)) return v.map(exact)
  if (v && typeof v === 'object') return Object.entries(v).map(([k, value]) => [k, exact(value)])
  return v
}
const record = (key: string, v: unknown) => {
  result[key] = createHash('sha256')
    .update(JSON.stringify(exact(v)))
    .digest('hex')
}
const originalTimeout = globalThis.setTimeout
let calls: unknown[] = []
globalThis.setTimeout = ((...args: Parameters<typeof setTimeout>) => {
  calls.push(['timeout', args[1]])
  return 0
}) as unknown as typeof setTimeout
const keys = ['money', 'flags', 'inventory', 'equipped', 'quick', 'notes', 'log'] as const
const state = (s = G()) => Object.fromEntries(keys.map((k) => [k, s[k]]))
let tracing = false
const unsub = useGame.subscribe((s, previous) => {
  if (tracing) calls.push(['set', keys.filter((k) => s[k] !== previous[k]), state(s)])
})
const off = bus.on('sfx', (...args) => {
  if (tracing) calls.push(['sfx', ...args, state()])
})
const reset = (patch: Partial<GameState> = {}) => {
  tracing = false
  useGame.setState({
    character: newCharacter(),
    money: 10000,
    inventory: { a_9mm: 5, w_pistol: 1, c_scrap: 12 },
    equipped: { weapon: 'w_pistol', armor: null },
    quick: [null, null, null, null, null, null, null, null],
    notes: [],
    log: [],
    time: 9.5,
    flags: {},
    rep: { settlers: 0 },
    economy: { metal: 0.4, food: -0.3, water: 0.1, medical: -0.2, electronics: 0.3, energy: 0 },
    companion: { id: 'kira', active: false, approval: 0, waiting: false, present: false },
    settings: { ...G().settings, traderCash: true },
    ...patch,
  })
  calls = []
}
const run = (key: string, f: () => unknown) => {
  calls = []
  tracing = true
  let returned: unknown
  try {
    returned = f()
  } catch (e) {
    returned = { error: (e as Error).name, message: (e as Error).message }
  }
  tracing = false
  record(key, { returned, calls, state: state() })
}
try {
  for (const key of ['buyItem', 'sellItem', 'shopCash', 'shopPrice', 'shopStock'] as const) assert.strictEqual(trade[key], facade[key])
  record('factions', trade.SHOP_FACTION)
  for (const shop of Object.keys(SHOPS)) {
    for (const profile of ['base', 'skilled', 'hostile']) {
      reset()
      if (profile === 'skilled') useGame.setState({ character: { ...G().character, invested: { barter: 60 }, perks: ['manipulator'] }, rep: { settlers: 80 } })
      if (profile === 'hostile') useGame.setState({ rep: { settlers: -90 }, economy: {} })
      for (const item of Object.keys(ITEMS))
        record(`price:${shop}:${profile}:${item}`, {
          scarcity: trade.scarcityFor(shop, item),
          buy: trade.shopPrice(shop, item, true),
          sell: trade.shopPrice(shop, item, false),
        })
    }
    for (const saved of [undefined, null, false, {}, { a_9mm: 3, c_scrap: 0 }]) {
      reset({ flags: { ['shop:' + shop]: saved } })
      const one = trade.shopStock(shop),
        two = trade.shopStock(shop)
      assert.equal(one === two, !!saved, 'Только сохранённый stock возвращается по ссылке')
      if (saved) assert.strictEqual(one, saved)
      record(`stock:${shop}:${JSON.stringify(saved)}`, one)
    }
  }
  for (const shop of ['oskar', 'mama', 'unknown'])
    for (const enabled of [false, true])
      for (const time of [0, 9.5, 100])
        for (const saved of [undefined, 0, -3, 123.5, 'wrong', null]) {
          reset({ time, settings: { ...G().settings, traderCash: enabled }, flags: { ['cash:' + shop]: saved, ['cash_t:' + shop]: 12 } })
          record(`cash:${shop}:${enabled}:${time}:${String(saved)}`, trade.shopCash(shop))
        }
  for (const value of [-5, 0, 0.49, 0.5, 10.6, Infinity, NaN]) {
    reset()
    run(`set-cash:${String(value)}`, () => trade.setShopCash('oskar', value))
  }
  const scenarios = [
    'normal',
    'poor',
    'heavy',
    'companion',
    'empty-cash',
    'partial-cash',
    'no-cash-limit',
    'saved-stock',
    'empty-stock',
    'last-weapon',
    'quick-full',
    'medicine',
    'quest',
    'skilled',
  ]
  for (const shop of ['oskar', 'mama'])
    for (const scenario of scenarios)
      for (const n of [-2, 0, 1, 2, 99, 1.5])
        for (const action of ['buy', 'sell']) {
          reset()
          let item = shop === 'oskar' ? 'a_9mm' : 'm_bandage'
          if (scenario === 'last-weapon') item = 'w_pistol'
          if (scenario === 'medicine') item = 'm_stim'
          if (scenario === 'quest') item = 'q_package'
          useGame.setState({ inventory: { ...G().inventory, [item]: scenario === 'last-weapon' ? 1 : 5 } })
          if (scenario === 'poor') useGame.setState({ money: 0 })
          if (scenario === 'heavy') useGame.setState({ inventory: { ...G().inventory, c_scrap: 10000 } })
          if (scenario === 'companion') useGame.setState({ companion: { ...G().companion, active: true } })
          if (scenario === 'empty-cash') useGame.setState({ flags: { ['cash:' + shop]: 0 } })
          if (scenario === 'partial-cash') useGame.setState({ flags: { ['cash:' + shop]: trade.shopPrice(shop, item, false) * 2 } })
          if (scenario === 'no-cash-limit') useGame.setState({ settings: { ...G().settings, traderCash: false } })
          if (scenario === 'saved-stock') useGame.setState({ flags: { ['shop:' + shop]: { [item]: 2 } } })
          if (scenario === 'empty-stock') useGame.setState({ flags: { ['shop:' + shop]: {} } })
          if (scenario === 'quick-full') useGame.setState({ quick: Array(8).fill('w_crowbar') })
          if (scenario === 'skilled')
            useGame.setState({ character: { ...G().character, invested: { barter: 60 }, perks: ['manipulator'] }, rep: { settlers: 80 } })
          run(`${action}:${shop}:${scenario}:${n}`, () => (action === 'buy' ? trade.buyItem(shop, item, n) : trade.sellItem(shop, item, n)))
        }
  reset()
  run('roundtrip', () => {
    trade.buyItem('oskar', 'a_9mm', 3)
    trade.sellItem('oskar', 'a_9mm', 2)
    trade.buyItem('mama', 'm_stim')
    trade.sellItem('mama', 'm_stim')
  })
  reset({ inventory: { unknown: 2 } })
  run('buy-unknown', () => trade.buyItem('oskar', 'unknown'))
  run('sell-unknown', () => trade.sellItem('oskar', 'unknown'))
  const fixture = new URL('./fixtures/trade-runtime.json', import.meta.url)
  if (process.env.RECORD_TRADE === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
  assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')))
  console.log(`TRADE RUNTIME OK: ${Object.keys(result).length} точных контрактов цен/запасов/кассы/сделок и порядка set/note/sfx a2f6e94`)
} finally {
  tracing = false
  unsub()
  off()
  globalThis.setTimeout = originalTimeout
}
