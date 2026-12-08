import { CAT_NAMES, ITEMS, SCRAP_YIELD } from '../../../game/data'
import { assignQuick, dropItem, repairWeapon, scrapItem, useItem } from '../../../game/logic'
import { SKILLS } from '../../../game/rules'
import { Tag } from '../../kit'
import type { InventoryViewState } from './useInventoryController'
export function Details({ ctx }: { ctx: InventoryViewState }) {
  const { s, qty, setQty, it, w, curW, curArmor, cmp } = ctx
  return (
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
  )
}
