import './jsdomsetup'
import assert from 'node:assert/strict'
import { TUTORIAL } from '../src/game/tutorial'
import { engine } from '../src/engine/engine'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { Hud } from '../src/ui/Hud'
import { Menu } from '../src/ui/Menu'
import { Title } from '../src/ui/Title'
import { DialogueUI, ShopUI, TerminalUI, PauseUI, DeathUI, JobsUI, HomeUI } from '../src/ui/Overlays'
import { useGame } from '../src/game/store'
import { openDialogue } from '../src/game/logic'
import { ARCHETYPES } from '../src/game/rules'
import { deleteSave, writeSave } from '../src/engine/saves'

const errs: string[] = []
const oe = console.error; console.error = (...a: any[]) => { errs.push(String(a[0]).slice(0, 200)); }
const a = ARCHETYPES[1]
useGame.setState({ screen: 'game', character: { name: 'T', gender: 'x', look: 0, archetype: a.id, background: 'courier', special: a.special, invested: {}, tagged: a.tagged, level: 3, xp: 400, skillPoints: 4, perkPoints: 1, perks: [] }, inventory: { w_pistol: 1, a_9mm: 20, m_stim: 2, c_scrap: 4, doc_recipe_ammo: 1, f_ration: 1, w_shotgun: 1, ar_plates: 1 }, quick: ['w_pistol', null, null, null, null, null, null, null], lore: ['archon', 'powerline'], discovered: ['0,0', '0,1'], quests: { main_power: { stage: 'search', status: 'active', log: ['x'] } } })
const root = document.getElementById('root')!
const r = createRoot(root)
let bad = 0
const show = async (n: string, el: any, fn?: () => void) => {
  const before = errs.length
  try {
    await act(async () => { fn?.(); r.render(el); await new Promise((s) => setTimeout(s, 30)) })
    const err = errs.length > before
    if (err) bad++
    console.log(err ? 'ERR ' : 'OK  ', n, root.innerHTML.length, errs.slice(before).join(' | '))
  } catch (e: any) { bad++; console.log('THROW', n, e.message.split('\n')[0]) }
}
await show('hud', <Hud />)
// титульный экран: меню должно реально отрисоваться (а не вернуть null)
{
  const before = useGame.getState().screen
  useGame.setState({ screen: 'title', titleReady: true })
  await show('title', <Title ready />)
  const html = root.innerHTML
  const has = (s: string) => html.includes(s)
  const labels = [...root.querySelectorAll('nav[aria-label="Главное меню"] button')].map(b => b.getAttribute('aria-label'))
  const okT = has('ARCHON') && ['Новая игра','Продолжить','Загрузить игру','Настройки','Управление','О проекте'].every(label => labels.includes(label)) && labels.length === 6
  console.log(okT ? 'OK   title: меню собрано' : 'ERR  title: меню пустое', html.length)
  if (!okT) bad++
  // без сохранений «Продолжить» заблокировано
  const btns = Array.from(root.querySelectorAll('button')).map((b) => b.textContent ?? '')
  const cont = btns.find((s) => s.includes('Продолжить')) ?? ''
  if (!cont) { bad++; console.log('ERR  title: нет кнопки «Продолжить»') }
  useGame.setState({ screen: before })
}
await writeSave('slot3', { character: { level: 1 }, flags: { bunker_mode: true }, pos: { x: 0, y: 0, z: 58, yaw: 0, pitch: 0 } }, 'Стартовый бункер')
useGame.setState({ screen: 'title' })
await show('title:bunker-surface-exit', <Title ready />)
assert.ok(root.textContent?.includes('Выйти из бункера на поверхность'), 'главное меню предлагает прямой выход, если последнее сохранение из бункера')
await deleteSave('slot3')
useGame.setState({ screen: 'game' })
await show('pause', <PauseUI />)
await show('death', <DeathUI />)
for (const t of ['character', 'inventory', 'skills', 'perks', 'quests', 'map', 'journal', 'factions', 'companion', 'archive', 'system'] as const) await show('menu:' + t, <Menu />, () => useGame.setState({ menu: t }))
await show('menu:system:bunker-exit', <Menu />, () => useGame.setState({ menu: 'system', flags: { ...useGame.getState().flags, bunker_mode: true } }))
assert.ok(root.textContent?.includes('Выйти на поверхность'), 'системное меню стартового бункера показывает пункт выхода')
useGame.setState({ flags: { ...useGame.getState().flags, bunker_mode: false } })
await show('dialogue', <DialogueUI />, () => openDialogue('crowe'))
await show('dialogue gk', <DialogueUI />, () => openDialogue('gatekeeper', 'door'))
await show('dialogue kira', <DialogueUI />, () => openDialogue('kira'))
await show('shop', <ShopUI />, () => useGame.setState({ shop: { id: 'oskar', npcName: 'x' }, dialogue: null, money: 500 }))
await show('jobs', <JobsUI />, () => useGame.setState({ jobsOpen: true }))
await show('home:sleep', <HomeUI />, () => useGame.setState({ homeUi: 'sleep', hp: 40, bleeding: true }))
assert.ok(root.textContent?.includes('Кровать · Жилой блок, кв. 3'))
await show('home:stash', <HomeUI />, () => useGame.setState({ homeUi: 'stash', stash: { d_water: 2 }, inventory: { ...useGame.getState().inventory, c_scrap: 3 } }))
assert.ok(root.textContent?.includes('Личный ящик · Жилой блок, кв. 3'))
const depositBtn = [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('сложить материалы'))!
assert.ok(depositBtn && !depositBtn.disabled)
await act(async () => { depositBtn.click() })
assert.equal(useGame.getState().stash.c_scrap, 3)
useGame.setState({ homeUi: null })
for (const id of ['admin', 'church', 'archive_door', 'archive_main', 'relay', 'raider', 'gen', 'residential_log', 'home_order', 'proc:1:2', 'bunkerX']) await show('term:' + id, <TerminalUI />, () => useGame.setState({ terminal: { id }, hacked: { ...useGame.getState().hacked } }))
// Маршрут появления: подсказка называет реального стражника, а не Кроува в администрации.
assert.match(TUTORIAL.find(s => s.id === 'talk')!.text, /Боллард/)
assert.doesNotMatch(TUTORIAL.find(s => s.id === 'talk')!.hint, /Кроув/)
await show('term:gen:keyboard', <TerminalUI key="gen-keyboard" />, () => useGame.setState({ terminal: { id: 'gen' }, menu: null, flags: {}, quests: {} }))
for (const code of ['Tab', 'Space', 'ArrowUp', 'ArrowDown']) {
  const event = new window.KeyboardEvent('keydown', { code, cancelable: true })
  engine.onKey(event)
  assert.equal(event.defaultPrevented, false, `Терминал: ${code} не должен блокироваться игровыми биндами`)
  assert.equal(useGame.getState().menu, null)
}
const warning = [...root.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.includes('Предупреждение системы'))
assert.ok(warning, 'Запись терминала должна быть нативной кнопкой для Tab/Enter/Space')
assert.equal(warning.type, 'button')
assert.equal(warning.getAttribute('aria-pressed'), 'false')
warning.focus()
assert.equal(document.activeElement, warning)
await act(async () => { warning.click() })
assert.equal(warning.getAttribute('aria-pressed'), 'true')
assert.equal(useGame.getState().quests.main_power?.stage, 'found')
assert.equal(useGame.getState().flags['read:gen:g2'], true)
console.error = oe
console.log(bad ? `UI FAILS ${bad}` : 'UI OK')
process.exit(bad ? 1 : 0)
