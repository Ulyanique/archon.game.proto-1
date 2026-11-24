import './stubs'
;(globalThis as any).navigator = { getGamepads: () => [], gpu: undefined }
;(globalThis as any).indexedDB = undefined
import { renderToString } from 'react-dom/server'
import { Hud } from '../src/ui/Hud'
import { Menu } from '../src/ui/Menu'
import { Title } from '../src/ui/Title'
import { DialogueUI, ShopUI, TerminalUI, PauseUI, DeathUI } from '../src/ui/Overlays'
import { useGame } from '../src/game/store'
import { openDialogue } from '../src/game/logic'
import { ARCHETYPES } from '../src/game/rules'

const a = ARCHETYPES[1]
useGame.setState({ screen: 'game', character: { name: 'T', gender: 'x', look: 0, archetype: a.id, background: 'courier', special: a.special, invested: {}, tagged: a.tagged, level: 3, xp: 400, skillPoints: 4, perkPoints: 1, perks: [] }, inventory: { w_pistol: 1, a_9mm: 20, m_stim: 2, c_scrap: 4, doc_recipe_ammo: 1, f_ration: 1 }, quick: ['w_pistol', null, null, null, null, null, null, null], lore: ['archon', 'powerline'], discovered: ['0,0', '0,1'], quests: { main_power: { stage: 'search', status: 'active', log: ['x'] } } })
const tests: [string, () => string][] = [['hud', () => renderToString(<Hud />)], ['pause', () => renderToString(<PauseUI />)], ['death', () => renderToString(<DeathUI />)], ['title', () => renderToString(<Title ready />)]]
for (const t of ['character', 'inventory', 'skills', 'perks', 'quests', 'map', 'journal', 'factions', 'companion', 'archive', 'settings', 'system'] as const) tests.push(['menu:' + t, () => { useGame.setState({ menu: t }); return renderToString(<Menu />) }])
tests.push(['dialogue', () => { openDialogue('crowe'); return renderToString(<DialogueUI />) }])
tests.push(['dialogue gk', () => { openDialogue('gatekeeper', 'door'); return renderToString(<DialogueUI />) }])
tests.push(['shop', () => { useGame.setState({ shop: { id: 'oskar', npcName: 'x' } }); return renderToString(<ShopUI />) }])
for (const id of ['admin', 'church', 'archive_door', 'archive_main', 'relay', 'raider', 'gen', 'proc:1:2', 'bunkerX']) tests.push(['term:' + id, () => { useGame.setState({ terminal: { id } }); return renderToString(<TerminalUI />) }])
let bad = 0
for (const [n, f] of tests) { try { const s = f(); console.log('OK ', n, s.length) } catch (e: any) { bad++; console.log('ERR', n, e.message.split('\n')[0]) } }
console.log(bad ? 'FAILS ' + bad : 'ALL OK')
process.exit(0)
