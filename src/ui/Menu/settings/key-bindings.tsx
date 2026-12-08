import { BINDING_NAMES, DEFAULT_BINDINGS } from '../../../game/store'
import { Title } from '../../kit'
import type { SettingsControllerState } from './useSettingsController'
export function KeyBindings({ ctx }: { ctx: SettingsControllerState }) {
  const { st, rebind, setRebind, upd } = ctx
  return (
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
  )
}
