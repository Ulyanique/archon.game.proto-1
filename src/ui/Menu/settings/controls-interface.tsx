import { Title } from '../../kit'
import { Slider, Toggle } from '../controls'
import type { SettingsControllerState } from './useSettingsController'
import type { Settings } from '../../../game/store'

const COLORBLIND: { id: Settings['colorblind']; label: string }[] = [
  { id: 'none', label: 'Выкл' },
  { id: 'deuteranopia', label: 'Дейтеранопия' },
  { id: 'protanopia', label: 'Протанопия' },
  { id: 'tritanopia', label: 'Тританопия' },
]

export function ControlsInterface({ ctx }: { ctx: SettingsControllerState }) {
  const { st, upd } = ctx
  return (
    <div>
      <Title>Управление</Title>
      <Slider
        label="Чувствительность"
        value={st.sens}
        min={0.2}
        max={3}
        step={0.05}
        onChange={(v) => upd({ sens: v })}
        fmt={(v) => v.toFixed(2)}
      />
      <Slider
        label="Чувств. при прицеливании"
        value={st.sensAim}
        min={0.1}
        max={2}
        step={0.05}
        onChange={(v) => upd({ sensAim: v })}
        fmt={(v) => v.toFixed(2)}
      />
      <Toggle label="Инверсия оси Y" value={st.invertY} onChange={(v) => upd({ invertY: v })} />
      <Toggle label="Ускорение мыши" value={st.accel} onChange={(v) => upd({ accel: v })} />
      <Title>Выживание</Title>
      <div className="flex gap-1">
        {(['Выкл', 'Лёгкое', 'Жёсткое'] as const).map((n, i) => (
          <button key={n} className={`btn ${st.survival === i ? 'good' : ''}`} onClick={() => upd({ survival: i as 0 | 1 | 2 })}>
            {n}
          </button>
        ))}
      </div>
      <div className="text-[11px] text-stone-500 mt-1 mb-2">Влияет на голод, жажду, кровотечения, радиацию и инфекции.</div>
      <Title>Интерфейс</Title>
      <Toggle label="Миникарта" value={st.showMinimap} onChange={(v) => upd({ showMinimap: v })} />
      <Toggle label="Компас" value={st.showCompass} onChange={(v) => upd({ showCompass: v })} />
      <Toggle label="Маркеры заданий" value={st.showMarkers} onChange={(v) => upd({ showMarkers: v })} />
      <Toggle label="Индикатор угроз" value={st.showThreat} onChange={(v) => upd({ showThreat: v })} />
      <Toggle label="Показать FPS и время кадра" value={st.showFps} onChange={(v) => upd({ showFps: v })} />
      <Toggle label="Автосохранение" value={st.autosave} onChange={(v) => upd({ autosave: v })} />
      <Toggle label="Касса торговцев" value={st.traderCash} onChange={(v) => upd({ traderCash: v })} />
      <div className="text-[11px] text-stone-500">
        Касса ограничивает, сколько торговец может выкупить за раз. Отключите, если хотите продавать без лимита.
      </div>
      <Title>Доступность</Title>
      <div className="text-[11px] text-stone-500 mb-1">Цветокоррекция кадра</div>
      <div className="flex gap-1 flex-wrap">
        {COLORBLIND.map((n) => (
          <button
            key={n.id}
            className={`btn ${st.colorblind === n.id ? 'good' : ''}`}
            onClick={() => upd({ colorblind: n.id })}
          >
            {n.label}
          </button>
        ))}
      </div>
      <div className="text-[11px] text-stone-500 mt-1 mb-2">
        Пересчитывает цвета мира и интерфейса под тип дальтонизма. Это имитация: она не заменяет дублирование
        информации текстом или формой.
      </div>
      <Slider
        label="Масштаб интерфейса"
        value={st.uiScale}
        min={0.8}
        max={1.4}
        step={0.05}
        onChange={(v) => upd({ uiScale: v })}
        fmt={(v) => `${Math.round(v * 100)}%`}
      />
      <Toggle label="Отключить тряску камеры" value={st.noShake} onChange={(v) => upd({ noShake: v })} />
      <div className="text-[11px] text-stone-500">
        Убирает покачивание и крен камеры при ходьбе и беге. Системная настройка «уменьшить движение» действует
        независимо от этого переключателя.
      </div>
      <Toggle label="Без спешки" value={st.noRush} onChange={(v) => upd({ noRush: v })} />
      <div className="text-[11px] text-stone-500">Решения на время, например в ночном эфире, ждут вас сколько нужно.</div>
    </div>
  )
}
