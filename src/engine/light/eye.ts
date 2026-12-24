import { playerLight } from './state'

/** Экспозиция при полном свете и в темноте. Темнота остаётся темнотой: добавляется меньше ступени. */
export const EYE = { base: 1.15, bright: 1.08, dark: 1.85 } as const
interface Exposed { toneMappingExposure: number }
export const eyeTarget = (level: number) => EYE.dark + (EYE.bright - EYE.dark) * Math.sqrt(Math.max(0, Math.min(1, level)))

/** К свету глаз привыкает быстро, к темноте — медленно: выход из бункера слепит на мгновение. */
export function adaptEye(exposure: number, level: number, dt: number) {
  const target = eyeTarget(level), rate = target < exposure ? 1.6 : 0.45
  return exposure + (target - exposure) * (1 - Math.exp(-rate * Math.max(0, dt)))
}

let settled = false
export function updateEye(renderer: Exposed, dt: number) {
  if (playerLight.level === null) return
  // После загрузки глаз уже привык: иначе ночь начиналась бы с нескольких секунд черноты.
  renderer.toneMappingExposure = settled ? adaptEye(renderer.toneMappingExposure, playerLight.level, dt) : eyeTarget(playerLight.level)
  settled = true
}
/** Рендерер общий с титулом и сценами редактора: у них экспозиция своя и ночь к ним не переносится. */
export function resetEye(renderer?: Exposed) {
  settled = false
  if (renderer) renderer.toneMappingExposure = EYE.base
}
