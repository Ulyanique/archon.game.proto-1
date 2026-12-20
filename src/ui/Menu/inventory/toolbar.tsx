import type { InventoryViewState } from './useInventoryController'

export function Toolbar({ ctx }: { ctx: InventoryViewState }) {
  const { q, setQ, sort, setSort, view, setView, sub, setSub, readyRecipes } = ctx
  return (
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
  )
}
