import './jsdomsetup'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { Hud } from '../src/ui/Hud'
import { Menu } from '../src/ui/Menu'
import { Title } from '../src/ui/Title'
import { DialogueUI, ShopUI, TerminalUI, PauseUI, DeathUI, JobsUI } from '../src/ui/Overlays'
import { useGame } from '../src/game/store'
import { openDialogue } from '../src/game/logic'
import { ARCHETYPES } from '../src/game/rules'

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
await show('pause', <PauseUI />)
await show('death', <DeathUI />)
for (const t of ['character', 'inventory', 'skills', 'perks', 'quests', 'map', 'journal', 'factions', 'companion', 'archive', 'system'] as const) await show('menu:' + t, <Menu />, () => useGame.setState({ menu: t }))
await show('dialogue', <DialogueUI />, () => openDialogue('crowe'))
await show('dialogue gk', <DialogueUI />, () => openDialogue('gatekeeper', 'door'))
await show('dialogue kira', <DialogueUI />, () => openDialogue('kira'))
await show('shop', <ShopUI />, () => useGame.setState({ shop: { id: 'oskar', npcName: 'x' }, dialogue: null, money: 500 }))
await show('jobs', <JobsUI />, () => useGame.setState({ jobsOpen: true }))
for (const id of ['admin', 'church', 'archive_door', 'archive_main', 'relay', 'raider', 'gen', 'proc:1:2', 'bunkerX']) await show('term:' + id, <TerminalUI />, () => useGame.setState({ terminal: { id }, hacked: { ...useGame.getState().hacked } }))
console.error = oe
console.log(bad ? `UI FAILS ${bad}` : 'UI OK')
process.exit(bad ? 1 : 0)
