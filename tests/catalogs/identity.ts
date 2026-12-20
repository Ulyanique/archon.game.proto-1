// Проверяет не только равные значения, но и единственного владельца каждой записи.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { ENEMIES, FISTS, ITEMS, WEAPONS, CAT_NAMES } from '../../src/game/data'
import { NPCS, TERMINALS } from '../../src/game/story'
import { W } from '../../src/game/data/weapons'
import { I } from '../../src/game/data/items'
import { W as weaponFactory } from '../../src/game/data/weapons/factory'
import { I as itemFactory } from '../../src/game/data/items/factory'
import { FISTS as fists } from '../../src/game/data/weapons/fists'
import { CAT_NAMES as categories } from '../../src/game/data/items/categories'

export async function testCatalogIdentity() {
  assert.strictEqual(W, weaponFactory)
  assert.strictEqual(I, itemFactory)
  assert.strictEqual(FISTS, fists)
  assert.strictEqual(CAT_NAMES, categories)
  let count = 0
  for (const [dir, registry] of [
    ['data/weapons', WEAPONS],
    ['data/enemies', ENEMIES],
    ['data/items', ITEMS],
    ['story/npcs', NPCS],
    ['story/terminals', TERMINALS],
  ] as const) {
    const found = new Set<string>()
    const directory = new URL('../../src/game/' + dir + '/', import.meta.url)
    for (const file of readdirSync(directory).filter((name) => name.endsWith('.ts'))) {
      const exports: Record<string, unknown> = await import(new URL(file, directory).href)
      for (const [name, value] of Object.entries(exports)) {
        if (!(name in registry)) continue
        assert.ok(!found.has(name), 'Дублирующее определение: ' + dir + '/' + name)
        assert.strictEqual(value, registry[name], 'Реестр скопировал определение: ' + dir + '/' + name)
        found.add(name)
        count++
      }
    }
    assert.deepEqual([...found].sort(), Object.keys(registry).sort(), 'Не все записи вынесены в модули: ' + dir)
  }
  console.log(`CATALOG IDENTITY OK: ${count} определений + FISTS/категории/фабрики; реестры не копируют объекты`)
}
