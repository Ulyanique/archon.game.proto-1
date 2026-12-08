import { engine } from '../../../engine/engine'
import { Title } from '../../kit'
import { Slider, Toggle } from '../controls'
import type { SettingsControllerState } from './useSettingsController'
export function GraphicsAudio({ ctx }: { ctx: SettingsControllerState }) {
  const { st, upd } = ctx
  return (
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
        Профиль задаёт тени, дальность прорисовки, разрешение и число динамических источников света. Движок адаптивно снижает дальность при
        низком FPS. Рендер: WebGL2 {engine.gl2 ? '✓' : '✗'}.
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
  )
}
