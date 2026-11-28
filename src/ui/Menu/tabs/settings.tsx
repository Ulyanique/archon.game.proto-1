import { useEffect, useState } from 'react'
import { engine } from '../../../engine/engine'
import { BINDING_NAMES, DEFAULT_BINDINGS, useGame, type Settings } from '../../../game/store'
import { Title } from '../../kit'
import { Slider, Toggle } from '../controls'

export function SettingsTab() {
  const st = useGame((s) => s.settings)
  const set = useGame((s) => s.set)
  const [rebind, setRebind] = useState<string | null>(null)
  const upd = (p: Partial<Settings>, applyQ = false) => {
    set({ settings: { ...st, ...p } })
    setTimeout(() => {
      import('../../../engine/audio').then((m) => m.audio.setVolumes(useGame.getState().settings))
      if (applyQ) engine.applyQuality()
    }, 0)
  }
  useEffect(() => {
    if (!rebind) return
    const h = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.code !== 'Escape') upd({ bindings: { ...st.bindings, [rebind]: e.code } })
      setRebind(null)
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  })
  return (
    <div className="grid grid-cols-3 gap-6">
      <div>
        <Title>Графика</Title>
        <div className="flex gap-1 mb-2">
          {(['low', 'medium', 'high', 'ultra'] as const).map((q) => (
            <button key={q} className={`btn ${st.quality === q ? 'good' : ''}`} onClick={() => upd({ quality: q }, true)}>
              {{ low: 'Низкое', medium: 'Среднее', high: 'Высокое', ultra: 'Ультра' }[q]}
            </button>
          ))}
        </div>
        <div className="text-[11px] text-stone-500 mb-2">
          Профиль задаёт тени, дальность прорисовки, разрешение и число динамических источников света. Движок адаптивно снижает дальность
          при низком FPS. Рендер: WebGL2 {engine.gl2 ? '✓' : '✗'}.
        </div>
        <Toggle label="Тени" value={st.shadows} onChange={(v) => upd({ shadows: v }, true)} />
        <Slider label="Поле зрения" value={st.fov} min={60} max={110} step={1} onChange={(v) => upd({ fov: v }, true)} />
        <Title>Звук</Title>
        <Slider
          label="Общая"
          value={st.volMaster}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => upd({ volMaster: v })}
          fmt={(v) => Math.round(v * 100) + '%'}
        />
        <Slider
          label="Музыка"
          value={st.volMusic}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => upd({ volMusic: v })}
          fmt={(v) => Math.round(v * 100) + '%'}
        />
        <Slider
          label="Эффекты"
          value={st.volSfx}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => upd({ volSfx: v })}
          fmt={(v) => Math.round(v * 100) + '%'}
        />
        <Slider
          label="Окружение"
          value={st.volAmb}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => upd({ volAmb: v })}
          fmt={(v) => Math.round(v * 100) + '%'}
        />
        <Slider
          label="Голос"
          value={st.volVoice}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => upd({ volVoice: v })}
          fmt={(v) => Math.round(v * 100) + '%'}
        />
      </div>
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
        <Toggle label="Показать FPS" value={st.showFps} onChange={(v) => upd({ showFps: v })} />
        <Toggle label="Автосохранение" value={st.autosave} onChange={(v) => upd({ autosave: v })} />
        <Toggle label="Касса торговцев" value={st.traderCash} onChange={(v) => upd({ traderCash: v })} />
        <div className="text-[11px] text-stone-500">
          Касса ограничивает, сколько торговец может выкупить за раз. Отключите, если хотите продавать без лимита.
        </div>
      </div>
      <div>
        <Title
          right={
            <button className="btn" onClick={() => upd({ bindings: { ...DEFAULT_BINDINGS } })}>
              Сбросить
            </button>
          }
        >
          Назначение клавиш
        </Title>
        {Object.keys(BINDING_NAMES).map((k) => (
          <div key={k} className="flex items-center justify-between text-xs py-0.5">
            <span className="text-stone-400">{BINDING_NAMES[k]}</span>
            <button className={`btn w-28 ${rebind === k ? 'good' : ''}`} onClick={() => setRebind(k)}>
              {rebind === k ? 'нажмите…' : st.bindings[k].replace('Key', '').replace('Digit', '')}
            </button>
          </div>
        ))}
        <div className="text-[11px] text-stone-500 mt-2">
          ЛКМ — огонь, ПКМ — прицел, колесо — смена оружия, 1–8 — слоты. Поддерживается геймпад (стики, RT/LT, A, B, X, Y).
        </div>
      </div>
    </div>
  )
}
