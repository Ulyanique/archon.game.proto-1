// Новые mine_board/mine_record добавляют только свои записи и TERMINALS:order/all.
// Эталон 0f2f05b: данные и порядок ключей сняты до выделения записей каталогов.
import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import * as data from '../src/game/data'
import * as story from '../src/game/story'
import { I } from '../src/game/data/items'
import { W } from '../src/game/data/weapons'
import { np, T, TE } from '../src/game/story/helpers'
import { getTerm } from '../src/ui/Overlays/hacking/resolver'
import { testCatalogIdentity } from './catalogs/identity'

// В отличие от обычного JSON.stringify, сохраняет undefined и порядок полей.
function exact(value: unknown): unknown {
  if (value === undefined) return ['undefined']
  if (Array.isArray(value)) return ['array', value.map(exact)]
  if (value && typeof value === 'object') return ['object', Object.entries(value).map(([k, v]) => [k, exact(v)])]
  assert.notEqual(typeof value, 'function', 'Каталог должен содержать данные, не скрытые исполняемые значения')
  return [typeof value, value]
}
const hash = (v: unknown) =>
  createHash('sha256')
    .update(JSON.stringify(exact(v)))
    .digest('hex')
const result: Record<string, string> = {}
const catalogs = { WEAPONS: data.WEAPONS, ENEMIES: data.ENEMIES, ITEMS: data.ITEMS, NPCS: story.NPCS, TERMINALS: story.TERMINALS }
for (const [name, entries] of Object.entries(catalogs)) {
  result[name + ':order'] = hash(Object.keys(entries))
  result[name + ':all'] = hash(entries)
  for (const [id, entry] of Object.entries(entries)) {
    result[name + ':' + id] = hash(entry)
    if ('id' in entry) assert.equal(entry.id, id)
  }
}
result.FISTS = hash(data.FISTS)
result.CAT_NAMES = hash(data.CAT_NAMES)
result.RECIPES = hash(data.RECIPES)
result.SCRAP_YIELD = hash(data.SCRAP_YIELD)
result.LOCATIONS = hash([story.ARCH, story.RAID, story.RELAY])
assert.strictEqual(W(data.FISTS), data.FISTS)
assert.strictEqual(np(story.NPCS.crowe), story.NPCS.crowe)
const extra = { tags: ['test'], use: { heal: 3 } }
const item = I('test', 'Тест', 'tool', 1, 2, 'Тест', extra)
assert.strictEqual(item.tags, extra.tags)
assert.strictEqual(item.use, extra.use)
result['factory:item'] = hash(item)
const entryExtra = { eff: [{ t: 'xp' as const, n: 4 }] }
const entry = TE('e', 'Тест', 'Текст', entryExtra)
assert.strictEqual(entry.eff, entryExtra.eff)
const entries = [entry],
  actions = [{ label: 'Тест', eff: entryExtra.eff }]
const terminal = T('Тест', 'Заголовок', entries, actions, 42)
assert.strictEqual(terminal.entries, entries)
assert.strictEqual(terminal.actions, actions)
result['factory:terminal'] = hash(terminal)
result['factory:terminal:optional'] = hash(T('Тест', 'Заголовок', []))
for (const [id, weapon] of Object.entries(data.WEAPONS)) {
  assert.ok(data.ITEMS[id], 'Нет предмета оружия: ' + id)
  if (weapon.ammo) assert.equal(data.ITEMS[weapon.ammo]?.cat, 'ammo')
}
for (const enemy of Object.values(data.ENEMIES)) for (const [id] of enemy.loot) assert.ok(data.ITEMS[id], 'Неизвестный лут: ' + id)
for (const item of Object.values(data.ITEMS)) assert.ok(data.CAT_NAMES[item.cat])
for (const [id, def] of Object.entries(story.TERMINALS)) assert.strictEqual(getTerm(id), def)
for (const id of ['proc:0:1', 'proc:7:3', 'missing']) result['resolver:' + id] = hash(getTerm(id))
const fixture = new URL('./fixtures/catalogs.json', import.meta.url)
if (process.env.RECORD_CATALOGS === '1') writeFileSync(fixture, JSON.stringify(result, null, 2) + '\n')
else assert.deepEqual(result, JSON.parse(readFileSync(fixture, 'utf8')), 'Изменены данные, порядок полей/ID или optional-поля каталогов')
console.log(`CATALOGS OK: ${Object.keys(result).length} точных контрактов 0f2f05b, связи предметов/оружия/лут-таблиц и identity фабрик`)
await testCatalogIdentity()
