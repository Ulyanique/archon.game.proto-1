import './jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ARCHETYPES, BACKGROUNDS, type Character } from '../src/game/rules'
import { ITEMS } from '../src/game/data'
import { newCharacter, useGame } from '../src/game/store'
import { canCreate, creationPoints, startingKit, withArchetype } from '../src/game/creation'
import { worldPaused, needsPointerCapture } from '../src/game/session'
import { CharacterCreate } from '../src/ui/CharacterCreate'
import { PlayGate } from '../src/ui/PlayGate'
import { engine } from '../src/engine/engine'

// Контракт реального стартового инвентаря, включая суммирование одинаковых вещей.
for (const arc of ARCHETYPES) for (const bg of BACKGROUNDS) {
  const kit = startingKit({ archetype: arc.id, background: bg.id })
  assert.equal(kit.inventory.a_9mm, bg.id === 'deserter' ? 54 : 24)
  assert.equal(kit.inventory.m_stim, arc.id === 'fighter' ? 3 : 2)
  assert.equal(kit.inventory.d_water, bg.id === 'courier' ? 4 : 2)
  assert.equal(kit.inventory.ar_jumpsuit, bg.id === 'deserter' ? 2 : 1)
  assert.equal(kit.money, 140 + (bg.id === 'courier' ? 60 : 0) + (arc.id === 'diplomat' ? 120 : 0))
  assert.equal(kit.equipped.armor, bg.id === 'courier' ? 'ar_coat' : 'ar_jumpsuit')
  assert.equal(kit.equipped.weapon, 'w_pistol')
  assert.equal(kit.inventory.t_hackkit, arc.id === 'tech' ? 1 : undefined)
  assert.equal(kit.inventory.t_lockpick, arc.id === 'shadow' ? 2 : undefined)
  assert.equal(kit.inventory.w_shotgun, arc.id === 'fighter' ? 1 : undefined)
  assert.equal(kit.inventory.t_toolkit, bg.id === 'technician' ? 1 : undefined)
  assert.equal(kit.inventory.t_scanner, bg.id === 'sleeper' ? 1 : undefined)
  assert.equal(kit.inventory.w_smg, bg.id === 'deserter' ? 1 : undefined)
  for (const [id, n] of Object.entries(kit.inventory)) assert.ok(ITEMS[id] && n > 0)
}
const fresh = startingKit(newCharacter()); fresh.inventory.a_9mm = 999
assert.equal(startingKit(newCharacter()).inventory.a_9mm, 24)
const draft = withArchetype(newCharacter(), 'fighter')
assert.ok(canCreate(draft)); draft.special.S = 10
assert.equal(ARCHETYPES.find((a) => a.id === 'fighter')!.special.S, 7)
const manual = withArchetype(newCharacter(), 'custom')
assert.equal(creationPoints(manual), 5); assert.ok(!canCreate(manual))
manual.special.S = 10; assert.ok(canCreate(manual))
manual.special.S = 11; assert.ok(!canCreate(manual))
manual.special.S = 9.5; assert.ok(!canCreate(manual))
console.log('ok   20 сочетаний снаряжения, независимые копии, границы характеристик')

const host = document.getElementById('root')!, root = createRoot(host)
const btn = (text: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(text))!
const click = async (el: HTMLElement) => { assert.ok(el); await act(async () => el.click()) }
const tab = (i: number) => host.querySelector<HTMLButtonElement>(`#create-tab-${i}`)!
const named = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
const oldNew = engine.newGame, oldLock = engine.lock, oldQuit = engine.quitToTitle
let submitted: Character | undefined, starts = 0, locks = 0, quits = 0
engine.newGame = (ch) => { submitted = ch; starts++ }
engine.lock = () => { locks++ }
engine.quitToTitle = () => { quits++ }
try {
  await act(async () => root.render(<CharacterCreate onBack={() => {}} />))
  assert.equal(btn('Боец').getAttribute('aria-pressed'), 'true')
  await click(btn('Ручная настройка'))
  await click(tab(3))
  assert.ok(btn('Войти в мир').disabled)
  for (let i = 0; i < 5; i++) await click(named('Увеличить: Сила'))
  assert.ok(named('Увеличить: Сила').disabled)
  assert.ok(!btn('Войти в мир').disabled)
  assert.equal(host.querySelector('output[aria-label="Сила"]')?.textContent, '10')
  await click(named('Уменьшить: Сила'))
  assert.ok(btn('Войти в мир').disabled)
  await click(named('Увеличить: Интеллект'))
  const skills = [...host.querySelectorAll<HTMLButtonElement>('.creator-skill')]
  for (const skill of skills.slice(0, 3)) await click(skill)
  assert.ok(skills[3].disabled)
  await click(skills[1]); assert.ok(!skills[3].disabled)
  await click(skills[3])
  await click(tab(2))
  const input = host.querySelector<HTMLInputElement>('#character-name')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!.call(input, '  Мира  ')
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
  })
  await click(btn('Женский')); await click(named('Оттенок 4'))
  await click(tab(1)); await click(btn('Техник-ремонтник'))
  await click(tab(3)); await click(tab(3))
  assert.equal(host.querySelector('output[aria-label="Сила"]')?.textContent, '9', 'переходы не сбрасывают ручную настройку')
  const tabs = host.querySelector('[role="tablist"]')!
  await act(async () => { tabs.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true })) })
  assert.equal(document.activeElement, tab(0))
  await act(async () => { tabs.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })) })
  assert.equal(document.activeElement, tab(3))
  await click(btn('Войти в мир')); await click(btn('Войти в мир'))
  assert.equal(starts, 1); assert.equal(locks, 1)
  assert.ok(submitted)
  assert.equal(submitted.name, 'Мира'); assert.equal(submitted.gender, 'f'); assert.equal(submitted.look, 3)
  assert.equal(submitted.background, 'technician'); assert.equal(submitted.special.S, 9); assert.equal(submitted.special.I, 6)
  assert.equal(submitted.tagged.length, 3); assert.equal(creationPoints(submitted), 0)
  console.log('ok   ручная настройка, лимит навыков, сохранение досье, вкладки и однократный старт')

  useGame.setState({ screen: 'game', locked: false, paused: false, menu: null, dialogue: null, terminal: null, shop: null, jobsOpen: false, gameOver: false })
  assert.ok(worldPaused(useGame.getState()) && needsPointerCapture(useGame.getState()))
  await act(async () => root.render(<PlayGate />))
  await click(btn('Начать управление')); assert.equal(locks, 2)
  await click(btn('Вернуться в меню')); assert.equal(quits, 1)
  await act(async () => { useGame.setState({ locked: true }) })
  assert.equal(host.querySelector('.play-gate'), null); assert.ok(!worldPaused(useGame.getState()))
  for (const overlay of [{ menu: 'map' as const }, { jobsOpen: true }, { homeUi: 'sleep' as const }, { homeUi: 'stash' as const }, { paused: true }, { dialogue: { npc: 'test', node: 'x' } }, { terminal: { id: 'x' } }, { shop: { id: 'x', npcName: 'x' } }]) {
    const state = { ...useGame.getState(), ...overlay }
    assert.ok(worldPaused(state)); assert.ok(!needsPointerCapture({ ...state, locked: false }))
  }
  console.log('ok   запрос управления и пауза при отсутствии захвата / открытых окнах')
} finally {
  engine.newGame = oldNew; engine.lock = oldLock; engine.quitToTitle = oldQuit
  await act(async () => root.unmount())
}
console.log('\nCREATION OK')
