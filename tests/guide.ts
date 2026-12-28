import './stubs'
import assert from 'node:assert/strict'
import { suggestHeadphones } from '../src/engine/hints/headphones'
import { sightInLight } from '../src/engine/light/state'
import { DEFAULT_BINDINGS, G, useGame } from '../src/game/store'
import { GUIDE, findGuide, guideLine, keyName } from '../src/game/guide'
import { LANTERN_HOURS } from '../src/game/lanterns'
import { CUTS_PER_SHIFT } from '../src/game/radio/shift'

// ── страницы ──
assert.equal(new Set(GUIDE.map((page) => page.id)).size, GUIDE.length)
for (const page of GUIDE) {
  assert.ok(page.lines.length >= 3 && page.lines.length <= 5, `${page.id}: страница читается за один взгляд`)
  for (const line of page.lines) assert.doesNotMatch(guideLine(line, DEFAULT_BINDINGS), /[{}]/, `${page.id}: неизвестная клавиша в «${line}»`)
}
const text = (id: string) => GUIDE.find((page) => page.id === id)!.lines.join(' ')
assert.ok(text('stealth').includes(`${LANTERN_HOURS} игровых часов`), 'срок фонаря совпадает с кодом')
assert.ok(sightInLight(0, 1) <= 0.52, '«вдвое ближе» в темноте — правда')
assert.equal(CUTS_PER_SHIFT, 3); assert.ok(text('radio').includes('три раза'))

// ── клавиши и поиск ──
assert.equal(keyName('KeyW'), 'W'); assert.equal(keyName('Space'), 'Пробел'); assert.equal(keyName('Digit2'), '2')
assert.equal(guideLine('{use} и {нет} и {nope}', { use: 'KeyT' }), 'T и {нет} и {nope}', 'своя клавиша подставляется, опечатка видна')
assert.equal(findGuide('  ').length, GUIDE.length)
assert.deepEqual(findGuide('ЛОДКА').map((page) => page.id), ['cars'], 'синонимы и регистр')
assert.ok(findGuide('буря крыша').some((page) => page.id === 'storm'))
assert.equal(findGuide('дракон').length, 0)

// ── наушники ──
useGame.setState({ flags: {}, notes: [] })
let asked = 0
const scary = () => { asked++; return true }
assert.equal(suggestHeadphones(() => false), false)
G().set({ settings: { ...G().settings, volMaster: 0 } })
assert.equal(suggestHeadphones(scary), false, 'без звука не советуем')
G().set({ settings: { ...G().settings, volMaster: 0.8 } })
assert.equal(suggestHeadphones(scary), true)
assert.equal(suggestHeadphones(scary), false)
assert.equal(asked, 1, 'после подсказки место больше не проверяется')
assert.equal(G().notes.length, 1)
console.log(`GUIDE OK: ${GUIDE.length} страниц, клавиши, поиск, подсказка про наушники`)
process.exit(0)
