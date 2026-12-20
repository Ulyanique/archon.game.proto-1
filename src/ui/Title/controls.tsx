export function Controls({ onBack }: { onBack: () => void }) {
  return (
    <div className="panel p-6 w-[860px] max-h-[86vh] overflow-y-auto text-sm leading-relaxed text-stone-300">
      <div className="flex justify-between items-center mb-5">
        <h2 className="panel-t">Управление</h2>
        <button className="btn" onClick={onBack}>
          ← Назад
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 text-xs mb-3 text-stone-400">
        <div>WASD — движение · Shift — бег · Ctrl — присесть · Space — прыжок</div>
        <div>E — взаимодействие · F — схватить объект (физика) · ЛКМ — бросить</div>
        <div>ЛКМ — огонь · ПКМ — прицел · R — перезарядка · G — граната</div>
        <div>Q — тактический режим · V — часть тела · 1–8 — быстрые слоты</div>
        <div>I — инвентарь · C — персонаж · M — карта · J — задания · Tab — меню</div>
        <div>L — фонарь · H — убрать оружие · Esc — пауза</div>
      </div>
      <p className="text-xs text-stone-400">
        В меню: ↑ ↓ — выбор · Enter — подтвердить · Esc — назад. Горячие клавиши указаны справа от пунктов.
      </p>
    </div>
  )
}
