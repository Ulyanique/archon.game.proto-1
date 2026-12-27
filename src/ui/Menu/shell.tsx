import { useRef } from 'react'
import { engine } from '../../engine/engine'
import { useGame, type TabId } from '../../game/store'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { ArchiveTab } from './tabs/archive'
import { CharacterTab } from './tabs/character'
import { CompanionTab } from './tabs/companion'
import { DebugTab } from './tabs/debug'
import { FactionsTab } from './tabs/factions'
import { GuideTab } from './tabs/guide'
import { InventoryTab } from './tabs/inventory'
import { JournalTab } from './tabs/journal'
import { MapTab } from './tabs/map'
import { PerksTab } from './tabs/perks'
import { QuestsTab } from './tabs/quests'
import { SkillsTab } from './tabs/skills'
import { SystemTab } from './tabs/system'

export const TABS: { id: TabId; name: string; key: string }[] = [
  { id: 'character', name: 'Персонаж', key: 'C' },
  { id: 'inventory', name: 'Инвентарь', key: 'I' },
  { id: 'skills', name: 'Навыки', key: 'K' },
  { id: 'perks', name: 'Перки', key: '' },
  { id: 'quests', name: 'Задания', key: 'J' },
  { id: 'map', name: 'Карта', key: 'M' },
  { id: 'journal', name: 'Журнал', key: '' },
  { id: 'factions', name: 'Фракции', key: 'O' },
  { id: 'companion', name: 'Компаньон', key: '' },
  { id: 'archive', name: 'Архив', key: 'B' },
  { id: 'guide', name: 'Справочник', key: '' },
  { id: 'system', name: 'Настройки и система', key: '' },
  // Телепорт к значимым местам: только в dev-сборке, в релиз не попадает.
  ...(import.meta.env.DEV ? [{ id: 'debug' as TabId, name: 'Телепорт (dev)', key: '' }] : []),
]

export function Menu() {
  const tab = useGame((s) => s.menu)!
  const ch = useGame((s) => s.character)
  const set = useGame((s) => s.set)
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card)
  return (
    <div ref={card} className="fixed inset-0 bg-black/80 backdrop-blur-[2px] flex items-center justify-center pointer-events-auto p-6" role="dialog" aria-modal="true" aria-label="меню">
      <div className="panel w-full max-w-[1280px] h-full max-h-[780px] flex flex-col">
        <div className="flex flex-wrap items-center border-b border-amber-700/30">
          <div className="px-4 text-amber-400 font-bold tracking-[.3em] text-sm">ARCHON</div>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => set({ menu: t.id })}
              className={`px-3 py-2.5 text-[11px] tracking-widest uppercase whitespace-nowrap border-b-2 ${tab === t.id ? 'border-amber-500 text-amber-300 bg-amber-500/10' : 'border-transparent text-stone-400 hover:text-stone-200'}`}
            >
              {t.name}
              {t.key && <span className="text-stone-600 ml-1">[{t.key}]</span>}
              {t.id === 'skills' && ch.skillPoints > 0 && <span className="ml-1 text-green-400">●</span>}
              {t.id === 'perks' && ch.perkPoints > 0 && <span className="ml-1 text-green-400">●</span>}
            </button>
          ))}
          <div className="flex-1" />
          <button className="px-4 text-stone-400 hover:text-white" onClick={() => engine.closeUI()}>
            ✕ Esc
          </button>
        </div>
        <div className="flex-1 overflow-hidden p-4">
          {tab === 'character' && <CharacterTab />}
          {tab === 'inventory' && <InventoryTab />}
          {tab === 'skills' && <SkillsTab />}
          {tab === 'perks' && <PerksTab />}
          {tab === 'quests' && <QuestsTab />}
          {tab === 'map' && <MapTab />}
          {tab === 'journal' && <JournalTab />}
          {tab === 'factions' && <FactionsTab />}
          {tab === 'companion' && <CompanionTab />}
          {tab === 'archive' && <ArchiveTab />}
          {tab === 'guide' && <GuideTab />}
          {tab === 'system' && <SystemTab />}
          {import.meta.env.DEV && tab === 'debug' && <DebugTab />}
        </div>
      </div>
    </div>
  )
}
