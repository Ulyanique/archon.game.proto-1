import { useMemo, useState } from 'react'
import { CAT_NAMES, ITEMS, RECIPES, SCRAP_YIELD, WEAPONS, type ItemCat } from '../../../game/data'
import { assignQuick, carryMax, craft, dropItem, recipeStatus, repairWeapon, scrapItem, useItem, weightOf } from '../../../game/logic'
import { SKILLS } from '../../../game/rules'
import { useGame } from '../../../game/store'
import { Bar, Tag } from '../../kit'

export function InventoryTab() {
  const s = useGame()
  const [cat, setCat] = useState<'all' | ItemCat>('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'name' | 'weight' | 'value'>('name')
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [sel, setSel] = useState<string | null>(null)
  const [sub, setSub] = useState<'items' | 'craft'>('items')
  const [qty, setQty] = useState(1)
  const ids = Object.keys(s.inventory).filter(
    (id) => ITEMS[id] && (cat === 'all' || ITEMS[id].cat === cat) && ITEMS[id].name.toLowerCase().includes(q.toLowerCase()),
  )
  ids.sort((a, b) =>
    sort === 'name'
      ? ITEMS[a].name.localeCompare(ITEMS[b].name)
      : sort === 'weight'
        ? ITEMS[b].weight * s.inventory[b] - ITEMS[a].weight * s.inventory[a]
        : ITEMS[b].value - ITEMS[a].value,
  )
  const cats = useMemo(
    () =>
      [
        'all',
        ...Array.from(
          new Set(
            Object.keys(s.inventory)
              .map((i) => ITEMS[i]?.cat)
              .filter(Boolean),
          ),
        ),
      ] as ('all' | ItemCat)[],
    [s.inventory],
  )
  const it = sel && s.inventory[sel] ? ITEMS[sel] : null
  const w = it ? WEAPONS[it.id] : null
  const curW = WEAPONS[s.equipped.weapon]
  const curArmor = s.equipped.armor ? (ITEMS[s.equipped.armor]?.dr ?? 0) : 0
  const wt = weightOf(),
    cm = carryMax()
  const cmp = (a: number, b: number, hi = true) => {
    const dlt = a - b
    if (!dlt) return null
    const good = hi ? dlt > 0 : dlt < 0
    return (
      <span className={good ? 'text-green-400' : 'text-red-400'}>
        {' '}
        ({dlt > 0 ? '+' : ''}
        {Math.round(dlt * 10) / 10})
      </span>
    )
  }
  const readyRecipes = RECIPES.filter((r) => !recipeStatus(r))
  return (
    <div className="grid grid-cols-[1fr_340px] gap-4 h-full">
      <div className="flex flex-col min-h-0">
        <div className="flex gap-2 mb-2 items-center flex-wrap">
          <button className={`btn ${sub === 'items' ? 'good' : ''}`} onClick={() => setSub('items')}>
            Предметы
          </button>
          <button className={`btn ${sub === 'craft' ? 'good' : ''}`} onClick={() => setSub('craft')}>
            Мастерская {readyRecipes.length > 0 && `(${readyRecipes.length})`}
          </button>
          <input
            className="bg-black/60 border border-stone-700 px-2 py-1 text-xs flex-1 min-w-[120px] outline-none focus:border-amber-500"
            placeholder="Поиск…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select className="bg-black/60 border border-stone-700 text-xs p-1" value={sort} onChange={(e) => setSort(e.target.value as any)}>
            <option value="name">По имени</option>
            <option value="weight">По весу</option>
            <option value="value">По цене</option>
          </select>
          <button className="btn" onClick={() => setView(view === 'list' ? 'grid' : 'list')}>
            {view === 'list' ? '▦ Сетка' : '☰ Список'}
          </button>
        </div>
        {sub === 'items' ? (
          <>
            <div className="flex gap-1 mb-2 flex-wrap">
              {cats.map((c) => (
                <button
                  key={c}
                  className={`text-[10px] px-2 py-0.5 border uppercase tracking-wider ${cat === c ? 'border-amber-500 text-amber-300' : 'border-stone-700 text-stone-500'}`}
                  onClick={() => setCat(c)}
                >
                  {c === 'all' ? 'Все' : CAT_NAMES[c]}
                </button>
              ))}
            </div>
            <div className={`flex-1 overflow-y-auto min-h-0 ${view === 'grid' ? 'grid grid-cols-6 gap-2 content-start' : ''}`}>
              {ids.map((id) => {
                const i = ITEMS[id]
                const eq = s.equipped.weapon === id || s.equipped.armor === id
                return view === 'list' ? (
                  <div
                    key={id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('item', id)}
                    onClick={() => setSel(id)}
                    onDoubleClick={() => useItem(id)}
                    className={`row px-2 py-1 text-xs flex items-center gap-2 cursor-pointer ${sel === id ? 'sel' : ''}`}
                  >
                    <span className="flex-1 truncate">
                      {eq && <span className="text-amber-400">[E] </span>}
                      {i.name}
                    </span>
                    <span className="text-stone-500 w-10 text-right">×{s.inventory[id]}</span>
                    <span className="text-stone-500 w-14 text-right">{(i.weight * s.inventory[id]).toFixed(1)} кг</span>
                    <span className="text-amber-500 w-12 text-right">{i.value}</span>
                  </div>
                ) : (
                  <div
                    key={id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('item', id)}
                    onClick={() => setSel(id)}
                    onDoubleClick={() => useItem(id)}
                    className={`border p-1 h-20 text-[10px] cursor-pointer flex flex-col justify-between ${sel === id ? 'border-amber-500 bg-amber-500/10' : 'border-stone-700 hover:border-stone-500'}`}
                  >
                    <div className="leading-tight">{i.name}</div>
                    <div className="flex justify-between text-stone-500">
                      <span>{eq ? 'E' : ''}</span>
                      <span>×{s.inventory[id]}</span>
                    </div>
                  </div>
                )
              })}
              {!ids.length && <div className="text-stone-500 text-xs p-4">Пусто</div>}
            </div>
            <div className="mt-2">
              <div className="text-[10px] text-stone-500 mb-1">Быстрые слоты — перетащите предмет на слот (клавиши 1–8)</div>
              <div className="flex gap-1">
                {s.quick.map((qq, i) => (
                  <div
                    key={i}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const id = e.dataTransfer.getData('item')
                      if (id && (ITEMS[id].cat === 'weapon' || ITEMS[id].cat === 'medicine' || ITEMS[id].use)) assignQuick(i, id)
                    }}
                    onClick={() => qq && assignQuick(i, null)}
                    title="Клик — очистить"
                    className="w-24 h-9 border border-stone-700 text-[10px] px-1 flex items-center bg-black/40"
                  >
                    <span className="text-stone-600 mr-1">{i + 1}</span>
                    <span className="truncate">{qq ? ITEMS[qq].name : '—'}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto min-h-0 space-y-1">
            <div className="text-[11px] text-stone-500 mb-2">Рецепты открываются через навыки, перки и найденные чертежи.</div>
            {RECIPES.map((r) => {
              const st = recipeStatus(r)
              return (
                <div key={r.id} className="border border-stone-800 p-2 flex items-center gap-3">
                  <div className="flex-1">
                    <div className="text-sm text-amber-200">{r.name}</div>
                    <div className="text-[11px] text-stone-500">
                      {Object.entries(r.needs)
                        .map(([i, n]) => `${ITEMS[i].name} ×${n} (${s.inventory[i] ?? 0})`)
                        .join(', ')}
                    </div>
                  </div>
                  {st ? <Tag tone="gray">{st}</Tag> : null}
                  <button className="btn good" disabled={!!st} onClick={() => craft(r.id)}>
                    Создать
                  </button>
                </div>
              )
            })}
          </div>
        )}
        <div className="mt-2">
          <Bar value={wt} max={cm} label={`Вес · ${s.money} кр.`} color="#d9962b" warn={wt > cm} />
        </div>
      </div>
      <div className="border-l border-amber-700/20 pl-4 overflow-y-auto">
        {it ? (
          <>
            <div className="text-lg text-amber-200 leading-tight">{it.name}</div>
            <div className="flex gap-1 my-1">
              <Tag>{CAT_NAMES[it.cat]}</Tag>
              {it.quest && <Tag tone="green">Квестовый</Tag>}
            </div>
            <div className="text-xs text-stone-300 leading-relaxed my-2">{it.desc}</div>
            <div className="text-xs grid grid-cols-2 gap-y-0.5 text-stone-400">
              <div>Вес</div>
              <div>{it.weight} кг</div>
              <div>Стоимость</div>
              <div>{it.value} кр.</div>
              <div>Количество</div>
              <div>{s.inventory[it.id]}</div>
            </div>
            {w && it.cat === 'weapon' && (
              <div className="text-xs grid grid-cols-2 gap-y-0.5 mt-2 border-t border-stone-800 pt-2">
                <div>Урон</div>
                <div>
                  {w.dmg}
                  {w.pellets > 1 && ` ×${w.pellets}`}
                  {curW && curW.id !== w.id && cmp(w.dmg * w.pellets, curW.dmg * curW.pellets)}
                </div>
                <div>Темп стрельбы</div>
                <div>
                  {w.rpm}/мин{curW && curW.id !== w.id && cmp(w.rpm, curW.rpm)}
                </div>
                <div>Магазин</div>
                <div>{w.mag || '—'}</div>
                <div>Дальность</div>
                <div>{w.range} м</div>
                <div>Нач. скорость пули</div>
                <div>{w.vel || '—'} м/с</div>
                <div>Разброс</div>
                <div>
                  {w.spread}°{curW && curW.id !== w.id && cmp(w.spread, curW.spread, false)}
                </div>
                <div>Стоимость AP</div>
                <div>{w.ap}</div>
                <div>Навык</div>
                <div>{SKILLS.find((k) => k.id === w.skill)!.name}</div>
                {w.ammo && (
                  <>
                    <div>Боеприпасы</div>
                    <div>
                      {ITEMS[w.ammo].name} ({s.inventory[w.ammo] ?? 0})
                    </div>
                  </>
                )}
                <div>Состояние</div>
                <div>{Math.round(s.cond[w.id] ?? 100)}%</div>
              </div>
            )}
            {it.dr !== undefined && (
              <div className="text-xs mt-2">
                Сопротивление: {it.dr}
                {cmp(it.dr, curArmor)}
              </div>
            )}
            {it.use && (
              <div className="text-xs mt-2 text-green-300">
                {Object.entries(it.use)
                  .map(
                    ([k, v]) =>
                      `${({ heal: 'Здоровье', food: 'Сытость', water: 'Вода', rad: 'Радиация', stamina: 'Выносливость', bleed: 'Останавливает кровотечение', infection: 'Лечит инфекцию' } as any)[k] ?? k}${typeof v === 'number' ? ` ${v > 0 ? '+' : ''}${v}` : ''}`,
                  )
                  .join(' · ')}
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-1">
              <button className="btn good" onClick={() => useItem(it.id)}>
                {it.cat === 'weapon' ? 'Экипировать' : it.cat === 'armor' || it.cat === 'clothes' ? 'Надеть' : 'Использовать'}
              </button>
              {w && it.cat === 'weapon' && w.type !== 'melee' && w.type !== 'throw' && (
                <button className="btn" onClick={() => repairWeapon(it.id)}>
                  Ремонт
                </button>
              )}
              {SCRAP_YIELD[it.id] && (
                <button className="btn" onClick={() => scrapItem(it.id)}>
                  Разобрать
                </button>
              )}
            </div>
            <div className="mt-2 flex items-center gap-1 text-xs">
              <span className="text-stone-500">Слот:</span>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <button key={i} className="w-5 h-5 border border-stone-700 hover:border-amber-500" onClick={() => assignQuick(i, it.id)}>
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={s.inventory[it.id]}
                value={qty}
                onChange={(e) => setQty(Math.max(1, +e.target.value || 1))}
                className="w-14 bg-black/60 border border-stone-700 text-xs px-1 py-0.5"
              />
              <button
                className="btn bad"
                onClick={() => {
                  dropItem(it.id, qty)
                }}
              >
                Выбросить (разделить стек)
              </button>
            </div>
          </>
        ) : (
          <div className="text-stone-500 text-sm">Выберите предмет. Двойной клик — использовать.</div>
        )}
      </div>
    </div>
  )
}
