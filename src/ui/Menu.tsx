import { useEffect, useMemo, useRef, useState } from 'react'
import { useGame, BINDING_NAMES, DEFAULT_BINDINGS, type TabId, type Settings } from '../game/store'
import { ITEMS, CAT_NAMES, WEAPONS, RECIPES, SCRAP_YIELD, type ItemCat } from '../game/data'
import {
  SPECIAL_INFO, SKILLS, PERKS, FACTIONS, BACKGROUNDS, derived, skillValue, skillBase, xpForLevel, type SkillId,
} from '../game/rules'
import {
  useItem, dropItem, assignQuick, spendSkill, takePerk, perkAvailable, weightOf, carryMax, craft, recipeStatus, scrapItem, repairWeapon, skillNow, questMarkers,
} from '../game/logic'
import { QUESTS, LORE, NPCS } from '../game/story'
import { Bar, Tag, Title, repLabel } from './kit'
import { engine } from '../engine/engine'
import { listSaves, deleteSave, type SaveMeta } from '../engine/saves'
import { heightAt, radAt, siteForCell, SITE_CELL, CHUNK } from '../engine/terrain'

const TABS: { id: TabId; name: string; key: string }[] = [
  { id: 'character', name: 'Персонаж', key: 'C' }, { id: 'inventory', name: 'Инвентарь', key: 'I' }, { id: 'skills', name: 'Навыки', key: 'K' }, { id: 'perks', name: 'Перки', key: '' },
  { id: 'quests', name: 'Задания', key: 'J' }, { id: 'map', name: 'Карта', key: 'M' }, { id: 'journal', name: 'Журнал', key: '' }, { id: 'factions', name: 'Фракции', key: 'R' },
  { id: 'companion', name: 'Компаньон', key: '' }, { id: 'archive', name: 'Архив', key: 'B' }, { id: 'system', name: 'Настройки и система', key: '' },
]

export function Menu() {
  const tab = useGame((s) => s.menu)!
  const ch = useGame((s) => s.character)
  const set = useGame((s) => s.set)
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-[2px] flex items-center justify-center pointer-events-auto p-6">
      <div className="panel w-full max-w-[1280px] h-full max-h-[780px] flex flex-col">
        <div className="flex items-center border-b border-amber-700/30 overflow-x-auto">
          <div className="px-4 text-amber-400 font-bold tracking-[.3em] text-sm">ARCHON</div>
          {TABS.map((t) => (
            <button key={t.id} onClick={() => set({ menu: t.id })} className={`px-3 py-3 text-[11px] tracking-widest uppercase whitespace-nowrap border-b-2 ${tab === t.id ? 'border-amber-500 text-amber-300 bg-amber-500/10' : 'border-transparent text-stone-400 hover:text-stone-200'}`}>
              {t.name}{t.key && <span className="text-stone-600 ml-1">[{t.key}]</span>}
              {t.id === 'skills' && ch.skillPoints > 0 && <span className="ml-1 text-green-400">●</span>}{t.id === 'perks' && ch.perkPoints > 0 && <span className="ml-1 text-green-400">●</span>}
            </button>
          ))}
          <div className="flex-1" />
          <button className="px-4 text-stone-400 hover:text-white" onClick={() => engine.closeUI()}>✕ Esc</button>
        </div>
        <div className="flex-1 overflow-hidden p-4">
          {tab === 'character' && <CharacterTab />}{tab === 'inventory' && <InventoryTab />}{tab === 'skills' && <SkillsTab />}{tab === 'perks' && <PerksTab />}
          {tab === 'quests' && <QuestsTab />}{tab === 'map' && <MapTab />}{tab === 'journal' && <JournalTab />}{tab === 'factions' && <FactionsTab />}
          {tab === 'companion' && <CompanionTab />}{tab === 'archive' && <ArchiveTab />}{tab === 'system' && <SystemTab />}
        </div>
      </div>
    </div>
  )
}

function CharacterTab() {
  const s = useGame()
  const ch = s.character; const d = derived(ch)
  const bg = BACKGROUNDS.find((b) => b.id === ch.background)!
  const next = xpForLevel(ch.level)
  return (
    <div className="grid grid-cols-3 gap-4 h-full overflow-y-auto">
      <div>
        <Title>Досье</Title>
        <div className="text-2xl text-amber-200">{ch.name}</div>
        <div className="text-xs text-stone-400 mb-2">Уровень {ch.level} · {bg.name}</div>
        <Bar value={ch.xp} max={next} label="Опыт" color="#5aa0d0" />
        <div className="mt-3 text-xs text-stone-300 leading-relaxed">{bg.desc}</div>
        <div className="mt-3 text-[11px] text-stone-500">{bg.perkHint}</div>
        <Title>Прогресс</Title>
        <div className="grid grid-cols-2 gap-1 text-xs">
          <div>Очки навыков</div><div className="text-green-400">{ch.skillPoints}</div><div>Очки перков</div><div className="text-green-400">{ch.perkPoints}</div>
          <div>Победы в бою</div><div>{s.stats.kills}</div><div>Мирные решения</div><div>{s.stats.peaceful}</div><div>Найдено секретов</div><div>{s.stats.secrets}</div><div>Кредиты</div><div className="text-amber-300">{s.money}</div>
        </div>
      </div>
      <div>
        <Title>S.P.E.C.I.A.L.</Title>
        {SPECIAL_INFO.map((i) => (
          <div key={i.key} className="mb-2">
            <div className="flex items-baseline justify-between"><span className="text-amber-300 text-sm">{i.short} · {i.name}</span><span className="text-xl text-white">{ch.special[i.key]}</span></div>
            <div className="text-[11px] text-stone-500 leading-snug">{i.desc}</div>
          </div>
        ))}
      </div>
      <div>
        <Title>Производные</Title>
        <div className="grid grid-cols-2 gap-y-1 text-xs">
          <div>Здоровье</div><div>{Math.round(s.hp)}/{d.hpMax}</div><div>Выносливость</div><div>{d.staminaMax}</div><div>Очки действий (AP)</div><div>{d.apMax}</div>
          <div>Переносимый вес</div><div>{weightOf()} / {carryMax()} кг</div><div>Скорость</div><div>×{d.speed.toFixed(2)}</div><div>Шанс крита</div><div>{Math.round(d.critChance * 100)}%</div>
          <div>Сопр. радиации</div><div>{Math.round(d.radResist * 100)}%</div><div>Очков за уровень</div><div>{d.skillPointsPerLevel}</div>
        </div>
        <Title>Состояние</Title>
        <div className="space-y-2"><Bar value={100 - s.hunger} max={100} label="Сытость" color="#6fa86a" /><Bar value={100 - s.thirst} max={100} label="Гидратация" color="#5aa0d0" /><Bar value={s.rad} max={100} label="Облучение" color="#a0c030" warn={s.rad > 60} /></div>
        <div className="mt-2 flex gap-1">{s.bleeding && <Tag tone="red">Кровотечение</Tag>}{s.infection && <Tag tone="green">Инфекция</Tag>}</div>
        <Title>Перки</Title>
        <div className="flex flex-wrap gap-1">{ch.perks.length ? ch.perks.map((p) => <Tag key={p}>{PERKS.find((x) => x.id === p)!.name}</Tag>) : <span className="text-xs text-stone-500">нет</span>}</div>
      </div>
    </div>
  )
}

function InventoryTab() {
  const s = useGame()
  const [cat, setCat] = useState<'all' | ItemCat>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'name' | 'weight' | 'value'>('name')
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [sel, setSel] = useState<string | null>(null)
  const [sub, setSub] = useState<'items' | 'craft'>('items')
  const [qty, setQty] = useState(1)
  const ids = Object.keys(s.inventory).filter((id) => ITEMS[id] && (cat === 'all' || ITEMS[id].cat === cat) && ITEMS[id].name.toLowerCase().includes(q.toLowerCase()))
  ids.sort((a, b) => sort === 'name' ? ITEMS[a].name.localeCompare(ITEMS[b].name) : sort === 'weight' ? ITEMS[b].weight * s.inventory[b] - ITEMS[a].weight * s.inventory[a] : ITEMS[b].value - ITEMS[a].value)
  const cats = useMemo(() => ['all', ...Array.from(new Set(Object.keys(s.inventory).map((i) => ITEMS[i]?.cat).filter(Boolean)))] as ('all' | ItemCat)[], [s.inventory])
  const it = sel && s.inventory[sel] ? ITEMS[sel] : null
  const w = it ? WEAPONS[it.id] : null
  const curW = WEAPONS[s.equipped.weapon]
  const curArmor = s.equipped.armor ? ITEMS[s.equipped.armor]?.dr ?? 0 : 0
  const wt = weightOf(), cm = carryMax()
  const cmp = (a: number, b: number, hi = true) => { const dlt = a - b; if (!dlt) return null; const good = hi ? dlt > 0 : dlt < 0; return <span className={good ? 'text-green-400' : 'text-red-400'}> ({dlt > 0 ? '+' : ''}{Math.round(dlt * 10) / 10})</span> }
  const readyRecipes = RECIPES.filter((r) => !recipeStatus(r))
  return (
    <div className="grid grid-cols-[1fr_340px] gap-4 h-full">
      <div className="flex flex-col min-h-0">
        <div className="flex gap-2 mb-2 items-center flex-wrap">
          <button className={`btn ${sub === 'items' ? 'good' : ''}`} onClick={() => setSub('items')}>Предметы</button>
          <button className={`btn ${sub === 'craft' ? 'good' : ''}`} onClick={() => setSub('craft')}>Мастерская {readyRecipes.length > 0 && `(${readyRecipes.length})`}</button>
          <input className="bg-black/60 border border-stone-700 px-2 py-1 text-xs flex-1 min-w-[120px] outline-none focus:border-amber-500" placeholder="Поиск…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="bg-black/60 border border-stone-700 text-xs p-1" value={sort} onChange={(e) => setSort(e.target.value as any)}><option value="name">По имени</option><option value="weight">По весу</option><option value="value">По цене</option></select>
          <button className="btn" onClick={() => setView(view === 'list' ? 'grid' : 'list')}>{view === 'list' ? '▦ Сетка' : '☰ Список'}</button>
        </div>
        {sub === 'items' ? (
          <>
            <div className="flex gap-1 mb-2 flex-wrap">{cats.map((c) => <button key={c} className={`text-[10px] px-2 py-0.5 border uppercase tracking-wider ${cat === c ? 'border-amber-500 text-amber-300' : 'border-stone-700 text-stone-500'}`} onClick={() => setCat(c)}>{c === 'all' ? 'Все' : CAT_NAMES[c]}</button>)}</div>
            <div className={`flex-1 overflow-y-auto min-h-0 ${view === 'grid' ? 'grid grid-cols-6 gap-2 content-start' : ''}`}>
              {ids.map((id) => {
                const i = ITEMS[id]; const eq = s.equipped.weapon === id || s.equipped.armor === id
                return view === 'list' ? (
                  <div key={id} draggable onDragStart={(e) => e.dataTransfer.setData('item', id)} onClick={() => setSel(id)} onDoubleClick={() => useItem(id)} className={`row px-2 py-1 text-xs flex items-center gap-2 cursor-pointer ${sel === id ? 'sel' : ''}`}>
                    <span className="flex-1 truncate">{eq && <span className="text-amber-400">[E] </span>}{i.name}</span><span className="text-stone-500 w-10 text-right">×{s.inventory[id]}</span><span className="text-stone-500 w-14 text-right">{(i.weight * s.inventory[id]).toFixed(1)} кг</span><span className="text-amber-500 w-12 text-right">{i.value}</span>
                  </div>
                ) : (
                  <div key={id} draggable onDragStart={(e) => e.dataTransfer.setData('item', id)} onClick={() => setSel(id)} onDoubleClick={() => useItem(id)} className={`border p-1 h-20 text-[10px] cursor-pointer flex flex-col justify-between ${sel === id ? 'border-amber-500 bg-amber-500/10' : 'border-stone-700 hover:border-stone-500'}`}>
                    <div className="leading-tight">{i.name}</div><div className="flex justify-between text-stone-500"><span>{eq ? 'E' : ''}</span><span>×{s.inventory[id]}</span></div>
                  </div>
                )
              })}
              {!ids.length && <div className="text-stone-500 text-xs p-4">Пусто</div>}
            </div>
            <div className="mt-2">
              <div className="text-[10px] text-stone-500 mb-1">Быстрые слоты — перетащите предмет на слот (клавиши 1–8)</div>
              <div className="flex gap-1">{s.quick.map((qq, i) => (
                <div key={i} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { const id = e.dataTransfer.getData('item'); if (id && (ITEMS[id].cat === 'weapon' || ITEMS[id].cat === 'medicine' || ITEMS[id].use)) assignQuick(i, id) }} onClick={() => qq && assignQuick(i, null)} title="Клик — очистить" className="w-24 h-9 border border-stone-700 text-[10px] px-1 flex items-center bg-black/40"><span className="text-stone-600 mr-1">{i + 1}</span><span className="truncate">{qq ? ITEMS[qq].name : '—'}</span></div>
              ))}</div>
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto min-h-0 space-y-1">
            <div className="text-[11px] text-stone-500 mb-2">Рецепты открываются через навыки, перки и найденные чертежи.</div>
            {RECIPES.map((r) => { const st = recipeStatus(r); return (
              <div key={r.id} className="border border-stone-800 p-2 flex items-center gap-3">
                <div className="flex-1"><div className="text-sm text-amber-200">{r.name}</div><div className="text-[11px] text-stone-500">{Object.entries(r.needs).map(([i, n]) => `${ITEMS[i].name} ×${n} (${s.inventory[i] ?? 0})`).join(', ')}</div></div>
                {st ? <Tag tone="gray">{st}</Tag> : null}<button className="btn good" disabled={!!st} onClick={() => craft(r.id)}>Создать</button>
              </div>) })}
          </div>
        )}
        <div className="mt-2"><Bar value={wt} max={cm} label={`Вес · ${s.money} кр.`} color="#d9962b" warn={wt > cm} /></div>
      </div>
      <div className="border-l border-amber-700/20 pl-4 overflow-y-auto">
        {it ? (
          <>
            <div className="text-lg text-amber-200 leading-tight">{it.name}</div>
            <div className="flex gap-1 my-1"><Tag>{CAT_NAMES[it.cat]}</Tag>{it.quest && <Tag tone="green">Квестовый</Tag>}</div>
            <div className="text-xs text-stone-300 leading-relaxed my-2">{it.desc}</div>
            <div className="text-xs grid grid-cols-2 gap-y-0.5 text-stone-400"><div>Вес</div><div>{it.weight} кг</div><div>Стоимость</div><div>{it.value} кр.</div><div>Количество</div><div>{s.inventory[it.id]}</div></div>
            {w && it.cat === 'weapon' && (
              <div className="text-xs grid grid-cols-2 gap-y-0.5 mt-2 border-t border-stone-800 pt-2">
                <div>Урон</div><div>{w.dmg}{w.pellets > 1 && ` ×${w.pellets}`}{curW && curW.id !== w.id && cmp(w.dmg * w.pellets, curW.dmg * curW.pellets)}</div>
                <div>Темп стрельбы</div><div>{w.rpm}/мин{curW && curW.id !== w.id && cmp(w.rpm, curW.rpm)}</div>
                <div>Магазин</div><div>{w.mag || '—'}</div><div>Дальность</div><div>{w.range} м</div><div>Нач. скорость пули</div><div>{w.vel || '—'} м/с</div>
                <div>Разброс</div><div>{w.spread}°{curW && curW.id !== w.id && cmp(w.spread, curW.spread, false)}</div><div>Стоимость AP</div><div>{w.ap}</div>
                <div>Навык</div><div>{SKILLS.find((k) => k.id === w.skill)!.name}</div>
                {w.ammo && <><div>Боеприпасы</div><div>{ITEMS[w.ammo].name} ({s.inventory[w.ammo] ?? 0})</div></>}
                <div>Состояние</div><div>{Math.round(s.cond[w.id] ?? 100)}%</div>
              </div>
            )}
            {it.dr !== undefined && <div className="text-xs mt-2">Сопротивление: {it.dr}{cmp(it.dr, curArmor)}</div>}
            {it.use && <div className="text-xs mt-2 text-green-300">{Object.entries(it.use).map(([k, v]) => `${({ heal: 'Здоровье', food: 'Сытость', water: 'Вода', rad: 'Радиация', stamina: 'Выносливость', bleed: 'Останавливает кровотечение', infection: 'Лечит инфекцию' } as any)[k] ?? k}${typeof v === 'number' ? ` ${v > 0 ? '+' : ''}${v}` : ''}`).join(' · ')}</div>}
            <div className="mt-3 flex flex-wrap gap-1">
              <button className="btn good" onClick={() => useItem(it.id)}>{it.cat === 'weapon' ? 'Экипировать' : it.cat === 'armor' || it.cat === 'clothes' ? 'Надеть' : 'Использовать'}</button>
              {w && it.cat === 'weapon' && w.type !== 'melee' && w.type !== 'throw' && <button className="btn" onClick={() => repairWeapon(it.id)}>Ремонт</button>}
              {SCRAP_YIELD[it.id] && <button className="btn" onClick={() => scrapItem(it.id)}>Разобрать</button>}
            </div>
            <div className="mt-2 flex items-center gap-1 text-xs"><span className="text-stone-500">Слот:</span>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <button key={i} className="w-5 h-5 border border-stone-700 hover:border-amber-500" onClick={() => assignQuick(i, it.id)}>{i + 1}</button>)}</div>
            <div className="mt-3 flex items-center gap-1"><input type="number" min={1} max={s.inventory[it.id]} value={qty} onChange={(e) => setQty(Math.max(1, +e.target.value || 1))} className="w-14 bg-black/60 border border-stone-700 text-xs px-1 py-0.5" /><button className="btn bad" onClick={() => { dropItem(it.id, qty); }}>Выбросить (разделить стек)</button></div>
          </>
        ) : <div className="text-stone-500 text-sm">Выберите предмет. Двойной клик — использовать.</div>}
      </div>
    </div>
  )
}

function SkillsTab() {
  const ch = useGame((s) => s.character)
  useGame((s) => s.inventory)
  return (
    <div className="h-full overflow-y-auto">
      <div className="flex justify-between"><Title>Навыки</Title><div className="text-sm text-green-400">Очков: {ch.skillPoints}</div></div>
      <div className="text-[11px] text-stone-500 mb-3">Эффективность навыка зависит от SPECIAL. Ключевые навыки (★) развиваются вдвое быстрее и имеют +15. Инструменты в инвентаре дают бонусы.</div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1">
        {SKILLS.map((k) => { const v = skillValue(ch, k.id); const now = skillNow(k.id); return (
          <div key={k.id} className="flex items-center gap-2 border-b border-stone-800 py-1.5">
            <div className="flex-1"><div className="text-sm">{ch.tagged.includes(k.id) && <span className="text-amber-400">★ </span>}{k.name}</div><div className="text-[10px] text-stone-500">{k.desc}</div></div>
            <div className="text-xs text-stone-500 w-24 text-right">база {skillBase(ch, k.id)} · +{ch.invested[k.id] ?? 0}</div>
            <div className="w-16 text-right text-lg text-amber-300">{now}{now > v && <span className="text-xs text-green-400">*</span>}</div>
            <button className="btn good" disabled={ch.skillPoints < 1 || v >= 100} onClick={() => spendSkill(k.id as SkillId)}>+</button>
          </div>) })}
      </div>
    </div>
  )
}

function PerksTab() {
  const ch = useGame((s) => s.character)
  useGame((s) => s.inventory)
  return (
    <div className="h-full overflow-y-auto">
      <div className="flex justify-between"><Title>Перки</Title><div className="text-sm text-green-400">Очков: {ch.perkPoints} · новый перк на каждом чётном уровне</div></div>
      <div className="grid grid-cols-2 gap-3">
        {PERKS.map((p) => { const why = perkAvailable(p); const has = ch.perks.includes(p.id); return (
          <div key={p.id} className={`border p-3 ${has ? 'border-green-600/60 bg-green-900/10' : 'border-stone-800'}`}>
            <div className="flex justify-between items-start"><div className="text-amber-200">{p.name}</div>{has ? <Tag tone="green">Получен</Tag> : <Tag tone="gray">ур. {p.level}</Tag>}</div>
            <div className="text-xs text-stone-300 my-1.5 leading-relaxed">{p.desc}</div>
            <div className="flex items-center justify-between"><div className="text-[10px] text-stone-500">{p.special && `${p.special[0]} ≥ ${p.special[1]} `}{p.skill && `${SKILLS.find((k) => k.id === p.skill![0])!.name} ≥ ${p.skill[1]}`}</div>
              {!has && <button className="btn good" disabled={!!why} onClick={() => takePerk(p.id)}>{why ?? 'Взять'}</button>}</div>
          </div>) })}
      </div>
    </div>
  )
}

function QuestsTab() {
  const quests = useGame((s) => s.quests)
  const ids = Object.keys(quests)
  const [sel, setSel] = useState<string | null>(ids[0] ?? null)
  const q = sel ? quests[sel] : null
  const def = sel ? QUESTS[sel] : null
  return (
    <div className="grid grid-cols-[300px_1fr] gap-4 h-full">
      <div className="overflow-y-auto border-r border-amber-700/20 pr-2">
        <Title>Журнал заданий</Title>
        {!ids.length && <div className="text-xs text-stone-500">Заданий пока нет. Поговорите с жителями «Приёмной-9».</div>}
        {ids.map((id) => (
          <div key={id} onClick={() => setSel(id)} className={`row p-2 cursor-pointer ${sel === id ? 'sel' : ''}`}>
            <div className="text-sm">{QUESTS[id].title}</div>
            <div className="flex gap-1 mt-0.5"><Tag tone="gray">{QUESTS[id].cat}</Tag>{quests[id].status === 'done' ? <Tag tone="green">Выполнено</Tag> : quests[id].status === 'failed' ? <Tag tone="red">Провалено</Tag> : <Tag>Активно</Tag>}</div>
          </div>
        ))}
      </div>
      <div className="overflow-y-auto">
        {q && def ? (
          <>
            <div className="text-2xl text-amber-200">{def.title}</div><div className="text-xs text-stone-500 mb-3">{def.cat}</div>
            <div className="text-sm text-stone-300 leading-relaxed mb-4">{def.desc}</div>
            {q.status === 'active' && <div className="border border-amber-600/40 bg-amber-500/5 p-3 mb-4"><div className="panel-t mb-1">Текущая цель</div><div className="text-sm">{def.stages[q.stage]}</div></div>}
            {q.outcome && <div className="border border-green-600/40 bg-green-500/5 p-3 mb-4"><div className="panel-t mb-1" style={{ color: '#6fa86a' }}>Исход</div><div className="text-sm">{def.outcomes?.[q.outcome]}</div></div>}
            <div className="panel-t mb-1">История</div>
            {q.log.map((l, i) => <div key={i} className="text-xs text-stone-400 border-l border-stone-700 pl-2 mb-1.5">{l}</div>)}
          </>
        ) : <div className="text-stone-500 text-sm">Выберите задание</div>}
      </div>
    </div>
  )
}

const colCache = new Map<string, string>()
function chunkColor(cx: number, cz: number): string {
  const k = cx + ',' + cz; let c = colCache.get(k); if (c) return c
  const x = cx * CHUNK + CHUNK / 2, z = cz * CHUNK + CHUNK / 2
  const h = heightAt(x, z), r = radAt(x, z)
  const l = Math.max(0.15, Math.min(0.75, 0.3 + h / 120))
  const R = Math.round(255 * (l * 0.85 + r * 0.1)), G = Math.round(255 * (l * 0.9 + r * 0.25)), B = Math.round(255 * (l * 0.8 - r * 0.1))
  c = `rgb(${R},${G},${B})`; colCache.set(k, c); return c
}
const MAP_KINDS = [
  { id: 'hub', name: 'Поселения', color: '#6fa86a' },
  { id: 'archive', name: 'Объект К', color: '#c0463a' },
  { id: 'hostile', name: 'Опасные', color: '#b8603a' },
  { id: 'site', name: 'Прочие сайты', color: '#d9962b' },
] as const
type MapKind = typeof MAP_KINDS[number]['id']
const kindOf = (type: string): MapKind => type === 'hub' || type === 'hamlet' ? 'hub' : type === 'archive' ? 'archive' : type === 'raidcamp' || type === 'camp' ? 'hostile' : 'site'

function MapTab() {
  const s = useGame()
  const ref = useRef<HTMLCanvasElement>(null)
  const [view, setView] = useState({ x: s.pose.x, z: s.pose.z, zoom: 0.5 })
  const [kinds, setKinds] = useState<Record<MapKind, boolean>>({ hub: true, archive: true, hostile: true, site: true })
  const [showQuests, setShowQuests] = useState(true)
  const drag = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const c = ref.current; if (!c) return
    const g = c.getContext('2d')!; const W = c.width, H = c.height
    g.fillStyle = '#05080a'; g.fillRect(0, 0, W, H)
    const toX = (x: number) => W / 2 + (x - view.x) * view.zoom, toY = (z: number) => H / 2 + (z - view.z) * view.zoom
    const sz = CHUNK * view.zoom
    for (const k of s.discovered) { const [cx, cz] = k.split(',').map(Number); const px = toX(cx * CHUNK), py = toY(cz * CHUNK); if (px < -sz || py < -sz || px > W || py > H) continue; g.fillStyle = chunkColor(cx, cz); g.fillRect(px, py, sz + 0.6, sz + 0.6) }
    g.strokeStyle = 'rgba(217,150,43,.07)'; g.lineWidth = 1
    for (let x = Math.floor((view.x - W / 2 / view.zoom) / 256) * 256; x < view.x + W / 2 / view.zoom; x += 256) { g.beginPath(); g.moveTo(toX(x), 0); g.lineTo(toX(x), H); g.stroke() }
    for (let z = Math.floor((view.z - H / 2 / view.zoom) / 256) * 256; z < view.z + H / 2 / view.zoom; z += 256) { g.beginPath(); g.moveTo(0, toY(z)); g.lineTo(W, toY(z)); g.stroke() }
    // сайты в открытых областях
    const ci0 = Math.floor((view.x - W / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL), ci1 = Math.floor((view.x + W / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL)
    const cj0 = Math.floor((view.z - H / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL), cj1 = Math.floor((view.z + H / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL)
    g.font = '11px monospace'
    for (let j = cj0; j <= cj1; j++) for (let i = ci0; i <= ci1; i++) {
      const st = siteForCell(i, j); if (!st) continue
      if (!kinds[kindOf(st.type)]) continue
      const key = Math.floor(st.x / CHUNK) + ',' + Math.floor(st.z / CHUNK)
      if (!s.discovered.includes(key) && st.type !== 'hub') continue
      const px = toX(st.x), py = toY(st.z)
      g.strokeStyle = '#d9962b'; g.fillStyle = st.type === 'hub' ? '#6fa86a' : st.type === 'archive' ? '#c0463a' : st.type === 'raidcamp' || st.type === 'camp' ? '#b8603a' : '#d9962b'
      g.beginPath(); g.arc(px, py, st.type === 'hub' ? 7 : 5, 0, 7); g.fill(); g.stroke()
      g.fillStyle = '#e8dcc0'; g.fillText(st.name, px + 9, py + 4)
    }
    if (showQuests) for (const m of questMarkers()) { const px = toX(m.x), py = toY(m.z); g.fillStyle = '#ffd060'; g.save(); g.translate(px, py); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore(); g.fillStyle = '#ffe9a0'; g.fillText(m.title, px + 10, py - 8) }
    const ppx = toX(s.pose.x), ppy = toY(s.pose.z)
    g.save(); g.translate(ppx, ppy); g.rotate(-s.pose.yaw + Math.PI); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 9); g.lineTo(6, -6); g.lineTo(-6, -6); g.closePath(); g.fill(); g.restore()
  }, [view, s.discovered, s.pose, s.quests, kinds, showQuests])
  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center mb-2"><Title>Карта мира · бесконечна · исследовано {s.discovered.length} секторов</Title>
        <div className="flex gap-1 items-center">
          {MAP_KINDS.map((k) => (
            <button key={k.id} className={`btn text-[10px] ${kinds[k.id] ? 'border-amber-500' : 'opacity-40'}`} onClick={() => setKinds((m) => ({ ...m, [k.id]: !m[k.id] }))}>
              <span className="inline-block w-2 h-2 mr-1 align-middle" style={{ background: k.color }} />{k.name}
            </button>
          ))}
          <button className={`btn text-[10px] ${showQuests ? 'border-amber-500' : 'opacity-40'}`} onClick={() => setShowQuests((v) => !v)}>◆ Задания</button>
          <button className="btn" onClick={() => setView({ x: s.pose.x, z: s.pose.z, zoom: view.zoom })}>◎ Я</button><button className="btn" onClick={() => setView({ ...view, zoom: Math.min(2, view.zoom * 1.4) })}>+</button><button className="btn" onClick={() => setView({ ...view, zoom: Math.max(0.08, view.zoom / 1.4) })}>−</button></div></div>
      <canvas ref={ref} width={1180} height={600} className="border border-amber-700/30 w-full flex-1 min-h-0 cursor-grab bg-black" style={{ objectFit: 'contain' }}
        onMouseDown={(e) => { drag.current = { x: e.clientX, y: e.clientY } }} onMouseUp={() => { drag.current = null }} onMouseLeave={() => { drag.current = null }}
        onMouseMove={(e) => { if (!drag.current) return; const sc = 1180 / (e.currentTarget.clientWidth || 1180); setView((v) => ({ ...v, x: v.x - (e.clientX - drag.current!.x) * sc / v.zoom, z: v.z - (e.clientY - drag.current!.y) * sc / v.zoom })); drag.current = { x: e.clientX, y: e.clientY } }}
        onWheel={(e) => setView((v) => ({ ...v, zoom: Math.max(0.08, Math.min(2, v.zoom * (e.deltaY < 0 ? 1.15 : 0.87))) }))} />
      <div className="text-[11px] text-stone-500 mt-1">Перетаскивание — сдвиг, колесо — масштаб. Неисследованные области скрыты; мир продолжается во все стороны. Зелёные пятна — зоны радиации, ◆ — активные задания. Фильтры сверху включают и выключают слои.</div>
    </div>
  )
}

function JournalTab() {
  const log = useGame((s) => s.log)
  const flags = useGame((s) => s.flags)
  const evts = (flags.evt_log as { kind: string; x: number; z: number; h: number }[] | undefined) ?? []
  const nameOf: Record<string, string> = { caravan: 'Караван', anomaly: 'Аномалия', ambush: 'Засада', trader: 'Бродячий торговец' }
  return (
    <div className="h-full overflow-y-auto">
      <Title>Встречи в пустоши · {evts.length}</Title>
      {evts.length ? [...evts].reverse().map((e, i) => (
        <div key={i} className="text-xs text-stone-300 border-l border-stone-700 pl-2 mb-1 flex gap-2">
          <span className="text-amber-500 w-32 shrink-0">{nameOf[e.kind] ?? e.kind}</span>
          <span className="text-stone-500">{String(Math.floor(e.h)).padStart(2, '0')}:{String(Math.round((e.h % 1) * 60)).padStart(2, '0')} · {e.x}, {e.z}</span>
        </div>
      )) : <div className="text-xs text-stone-500 mb-3">Встреч пока не было. Уходите дальше от Приёмной-9 — на периферии мир живее.</div>}
      <div className="mt-4"><Title>Журнал событий</Title>{[...log].reverse().map((l, i) => <div key={i} className="text-xs text-stone-300 border-l border-stone-700 pl-2 mb-1">{l}</div>)}{!log.length && <div className="text-xs text-stone-500">Пока тихо.</div>}</div>
    </div>
  )
}

function FactionsTab() {
  const rep = useGame((s) => s.rep)
  return (
    <div className="h-full overflow-y-auto grid grid-cols-2 gap-3">
      {FACTIONS.map((f) => { const v = rep[f.id] ?? 0; const [lab, cls] = repLabel(v); return (
        <div key={f.id} className="border border-stone-800 p-3">
          <div className="flex justify-between items-baseline"><div className="text-lg" style={{ color: f.color }}>{f.name}</div><div className={`text-xs ${cls}`}>{lab} ({v})</div></div>
          <div className="relative h-2 bg-black/70 border border-white/10 my-2"><div className="absolute top-0 bottom-0 w-px bg-white/40 left-1/2" /><div className="absolute top-0 bottom-0" style={{ background: f.color, left: v >= 0 ? '50%' : `${50 + v / 2}%`, width: `${Math.abs(v) / 2}%` }} /></div>
          <div className="text-xs text-stone-300 italic mb-2">«{f.ideology}»</div>
          <div className="text-[11px] text-stone-400 space-y-0.5"><div><span className="text-stone-500">Лидер:</span> {f.leader}</div><div><span className="text-stone-500">Экономика:</span> {f.economy}</div><div><span className="text-stone-500">Отношение к Архону:</span> {f.archon}</div><div><span className="text-stone-500">Внутренние конфликты:</span> {f.inner}</div></div>
        </div>) })}
      <div className="col-span-2 text-[11px] text-stone-500">Репутация контекстна: вы можете быть героем одного поселения и преступником для другого. Хартия, Церковь и Крысы по-разному реагируют на ваши поступки.</div>
    </div>
  )
}

function CompanionTab() {
  const c = useGame((s) => s.companion)
  const set = useGame((s) => s.set)
  const flags = useGame((s) => s.flags)
  const kira = NPCS.kira
  const q = useGame((s) => s.quests.comp_kira)
  return (
    <div className="h-full overflow-y-auto">
      <Title>Компаньоны</Title>
      <div className="border border-stone-800 p-4 max-w-2xl">
        <div className="flex justify-between"><div className="text-xl text-violet-300">{kira.name}</div>{c.active ? <Tag tone="green">В отряде</Tag> : <Tag tone="gray">Не в отряде</Tag>}</div>
        <div className="text-xs text-stone-400 mb-2">{kira.role}</div><div className="text-sm text-stone-300 mb-3">{kira.bio}</div>
        <Bar value={c.approval + 100} max={200} label={`Отношение: ${c.approval}`} color="#9a70c0" />
        <div className="text-xs text-stone-400 mt-3 space-y-1"><div>• Стреляет по врагам, использует укрытия; при тяжёлом ранении выбывает на 20 секунд.</div><div>• Видит скрытые панели и сообщает о них; помогает со взломом (+10 к Взлому и Электронике).</div><div>• Несёт часть груза (+40 кг). Лечит вас, если здоровье ниже 30%.</div><div>• Не одобряет убийства невинных, ложь и холодные решения. При отношении ниже −60 покидает вас.</div></div>
        {c.active && <div className="mt-3 flex gap-2"><button className="btn" onClick={() => { set({ flags: { ...flags, kira_wait: !flags.kira_wait } }) }}>{flags.kira_wait ? 'Идти за мной' : 'Ждать здесь'}</button></div>}
        {q && <div className="mt-3 text-xs text-amber-300">Личное задание: «{QUESTS.comp_kira.title}» — {q.status === 'done' ? 'выполнено' : 'в процессе'}</div>}
      </div>
    </div>
  )
}

function ArchiveTab() {
  const lore = useGame((s) => s.lore)
  const [sel, setSel] = useState(lore[0])
  return (
    <div className="grid grid-cols-[260px_1fr] gap-4 h-full">
      <div className="overflow-y-auto border-r border-amber-700/20"><Title>Архив</Title>{lore.map((id) => <div key={id} onClick={() => setSel(id)} className={`row p-2 text-sm cursor-pointer ${sel === id ? 'sel' : ''}`}>{LORE[id].title}</div>)}<div className="text-[10px] text-stone-600 p-2">Открыто записей: {lore.length}/{Object.keys(LORE).length}</div></div>
      <div className="overflow-y-auto">{sel && LORE[sel] && <><div className="text-2xl text-amber-200 mb-3">{LORE[sel].title}</div><div className="text-sm text-stone-300 leading-relaxed max-w-2xl">{LORE[sel].text}</div></>}</div>
    </div>
  )
}

function Slider({ label, value, min, max, step, onChange, fmt }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return <label className="flex items-center gap-3 text-xs py-1"><span className="w-44 text-stone-400">{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="flex-1 accent-amber-500" /><span className="w-12 text-right text-amber-300">{fmt ? fmt(value) : value}</span></label>
}
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex items-center gap-3 text-xs py-1 cursor-pointer"><span className="w-44 text-stone-400">{label}</span><button className={`btn ${value ? 'good' : ''}`} onClick={() => onChange(!value)}>{value ? 'Вкл' : 'Выкл'}</button></label>
}

export function SettingsTab() {
  const st = useGame((s) => s.settings)
  const set = useGame((s) => s.set)
  const [rebind, setRebind] = useState<string | null>(null)
  const upd = (p: Partial<Settings>, applyQ = false) => { set({ settings: { ...st, ...p } }); setTimeout(() => { import('../engine/audio').then((m) => m.audio.setVolumes(useGame.getState().settings)); if (applyQ) engine.applyQuality() }, 0) }
  useEffect(() => {
    if (!rebind) return
    const h = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (e.code !== 'Escape') upd({ bindings: { ...st.bindings, [rebind]: e.code } }); setRebind(null) }
    window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true)
  })
  return (
    <div className="grid grid-cols-3 gap-6">
      <div>
        <Title>Графика</Title>
        <div className="flex gap-1 mb-2">{(['low', 'medium', 'high', 'ultra'] as const).map((q) => <button key={q} className={`btn ${st.quality === q ? 'good' : ''}`} onClick={() => upd({ quality: q }, true)}>{{ low: 'Низкое', medium: 'Среднее', high: 'Высокое', ultra: 'Ультра' }[q]}</button>)}</div>
        <div className="text-[11px] text-stone-500 mb-2">Профиль задаёт тени, дальность прорисовки, разрешение и число динамических источников света. Движок адаптивно снижает дальность при низком FPS. Рендер: WebGL2 {engine.gl2 ? '✓' : '✗'}.</div>
        <Toggle label="Тени" value={st.shadows} onChange={(v) => upd({ shadows: v }, true)} />
        <Slider label="Поле зрения" value={st.fov} min={60} max={110} step={1} onChange={(v) => upd({ fov: v }, true)} />
        <Title>Звук</Title>
        <Slider label="Общая" value={st.volMaster} min={0} max={1} step={0.05} onChange={(v) => upd({ volMaster: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <Slider label="Музыка" value={st.volMusic} min={0} max={1} step={0.05} onChange={(v) => upd({ volMusic: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <Slider label="Эффекты" value={st.volSfx} min={0} max={1} step={0.05} onChange={(v) => upd({ volSfx: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <Slider label="Окружение" value={st.volAmb} min={0} max={1} step={0.05} onChange={(v) => upd({ volAmb: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <Slider label="Голос" value={st.volVoice} min={0} max={1} step={0.05} onChange={(v) => upd({ volVoice: v })} fmt={(v) => Math.round(v * 100) + '%'} />
      </div>
      <div>
        <Title>Управление</Title>
        <Slider label="Чувствительность" value={st.sens} min={0.2} max={3} step={0.05} onChange={(v) => upd({ sens: v })} fmt={(v) => v.toFixed(2)} />
        <Slider label="Чувств. при прицеливании" value={st.sensAim} min={0.1} max={2} step={0.05} onChange={(v) => upd({ sensAim: v })} fmt={(v) => v.toFixed(2)} />
        <Toggle label="Инверсия оси Y" value={st.invertY} onChange={(v) => upd({ invertY: v })} />
        <Toggle label="Ускорение мыши" value={st.accel} onChange={(v) => upd({ accel: v })} />
        <Title>Выживание</Title>
        <div className="flex gap-1">{(['Выкл', 'Лёгкое', 'Жёсткое'] as const).map((n, i) => <button key={n} className={`btn ${st.survival === i ? 'good' : ''}`} onClick={() => upd({ survival: i as 0 | 1 | 2 })}>{n}</button>)}</div>
        <div className="text-[11px] text-stone-500 mt-1 mb-2">Влияет на голод, жажду, кровотечения, радиацию и инфекции.</div>
        <Title>Интерфейс</Title>
        <Toggle label="Миникарта" value={st.showMinimap} onChange={(v) => upd({ showMinimap: v })} />
        <Toggle label="Компас" value={st.showCompass} onChange={(v) => upd({ showCompass: v })} />
        <Toggle label="Маркеры заданий" value={st.showMarkers} onChange={(v) => upd({ showMarkers: v })} />
        <Toggle label="Индикатор угроз" value={st.showThreat} onChange={(v) => upd({ showThreat: v })} />
        <Toggle label="Показать FPS" value={st.showFps} onChange={(v) => upd({ showFps: v })} />
        <Toggle label="Автосохранение" value={st.autosave} onChange={(v) => upd({ autosave: v })} />
        <Toggle label="Касса торговцев" value={st.traderCash} onChange={(v) => upd({ traderCash: v })} />
        <div className="text-[11px] text-stone-500">Касса ограничивает, сколько торговец может выкупить за раз. Отключите, если хотите продавать без лимита.</div>
      </div>
      <div>
        <Title right={<button className="btn" onClick={() => upd({ bindings: { ...DEFAULT_BINDINGS } })}>Сбросить</button>}>Назначение клавиш</Title>
        {Object.keys(BINDING_NAMES).map((k) => (
          <div key={k} className="flex items-center justify-between text-xs py-0.5"><span className="text-stone-400">{BINDING_NAMES[k]}</span><button className={`btn w-28 ${rebind === k ? 'good' : ''}`} onClick={() => setRebind(k)}>{rebind === k ? 'нажмите…' : st.bindings[k].replace('Key', '').replace('Digit', '')}</button></div>
        ))}
        <div className="text-[11px] text-stone-500 mt-2">ЛКМ — огонь, ПКМ — прицел, колесо — смена оружия, 1–8 — слоты. Поддерживается геймпад (стики, RT/LT, A, B, X, Y).</div>
      </div>
    </div>
  )
}

export function SystemTab({ pause }: { pause?: boolean }) {
  const [section, setSection] = useState<'saves' | 'settings'>('saves')
  return (
    <div className="h-full flex flex-col">
      <div className="flex gap-1 mb-3">
        <button className={`btn ${section === 'saves' ? 'good' : ''}`} onClick={() => setSection('saves')}>Сохранения и выход</button>
        <button className={`btn ${section === 'settings' ? 'good' : ''}`} onClick={() => setSection('settings')}>Настройки</button>
      </div>
      <div className="flex-1 overflow-y-auto min-h-0">
        {section === 'saves' ? <SavesPane pause={pause} /> : <SettingsTab />}
      </div>
    </div>
  )
}

function SavesPane({ pause }: { pause?: boolean }) {
  const [saves, setSaves] = useState<SaveMeta[]>([])
  const [busy, setBusy] = useState(false)
  const refresh = () => listSaves().then(setSaves)
  useEffect(() => { refresh() }, [])
  const slots = ['slot1', 'slot2', 'slot3']
  const names: Record<string, string> = { auto: 'Автосохранение', slot1: 'Слот 1', slot2: 'Слот 2', slot3: 'Слот 3' }
  return (
    <div className="max-w-3xl">
      <Title>Сохранения · IndexedDB · резервные копии · контрольные суммы</Title>
      {['auto', ...slots].map((slot) => { const m = saves.find((x) => x.slot === slot); return (
        <div key={slot} className="flex items-center gap-3 border border-stone-800 p-2 mb-1.5">
          <div className="w-36 text-sm">{names[slot]}</div>
          <div className="flex-1 text-xs text-stone-400">{m ? <>{m.label}<div className="text-[10px] text-stone-600">{new Date(m.ts).toLocaleString()} {!m.ok && <span className="text-red-400">· повреждено (будет использована копия)</span>}</div></> : 'пусто'}</div>
          {slot !== 'auto' && <button className="btn good" disabled={busy} onClick={async () => { setBusy(true); await engine.saveGame(slot); await refresh(); setBusy(false) }}>Сохранить</button>}
          <button className="btn" disabled={!m || busy} onClick={async () => { setBusy(true); await engine.loadGame(slot); setBusy(false) }}>Загрузить</button>
          {slot !== 'auto' && <button className="btn bad" disabled={!m} onClick={async () => { await deleteSave(slot); refresh() }}>✕</button>}
        </div>) })}
      <div className="mt-4 flex gap-2">
        {pause && <button className="btn good" onClick={() => engine.resume()}>Продолжить</button>}
        <button className="btn" onClick={() => { engine.saveGame('auto'); engine.quitToTitle() }}>В главное меню</button>
      </div>
      <div className="text-[11px] text-stone-500 mt-4">Игра полностью работает локально, без серверного соединения. Облачная синхронизация (Supabase) — опциональный модуль и в этой версии отключена.</div>
    </div>
  )
}
