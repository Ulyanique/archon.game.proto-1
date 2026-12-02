import { Crosshair } from './crosshair'
import { Damage } from './damage'
import { Heading } from './heading'
import { Intro } from './intro'
import { Notifications } from './notifications'
import { Objectives } from './objectives'
import { Tactical } from './tactical'
import { Target } from './target'
import { TouchControls } from './TouchControls'
import { Tutorial } from './tutorial'
import { useHudState } from './useHudState'
import { Vitals } from './vitals'
import { Weapon } from './weapon'
export function Hud() {
  const ctx = useHudState()
  return (
    <div className="fixed inset-0 pointer-events-none text-stone-200 select-none">
      {/* вспышка урона */}
      <Damage ctx={ctx} />
      {/* компас */}
      <Heading ctx={ctx} />
      {/* левый верх: время/место/кредиты/уведомления */}
      <Notifications ctx={ctx} />
      {/* правый верх: миникарта и задания */}
      <Objectives ctx={ctx} />
      {/* прицел */}
      <Crosshair ctx={ctx} />
      {/* цель */}
      <Target ctx={ctx} />
      {/* тактика */}
      <Tactical ctx={ctx} />
      {/* состояние */}
      <Vitals ctx={ctx} />
      {/* оружие */}
      <Weapon ctx={ctx} />
      {/* вступление */}
      <Intro ctx={ctx} />
      {/* обучение: один шаг за раз, без модальных окон */}
      <Tutorial ctx={ctx} />
      <TouchControls />
    </div>
  )
}
