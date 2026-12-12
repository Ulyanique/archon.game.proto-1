import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, metal } from '../../assemblies/resources'
import { label } from '../../assemblies/label'
import { mat } from '../../materials'

/** Этажный электрощиток со счётчиком Квартиры №3, пломбой, кабель-каналом и звонком на лестничной площадке. */
export function buildLandingMeterBox() {
  const p = new Parts()
  const dark = mat('dark')

  p.box('meter-cabinet', enamel, [0.42, 0.54, 0.14], [0, 1.48, 0.07])
  p.box('meter-door', metal, [0.38, 0.48, 0.016], [0, 1.48, 0.142])
  for (const hy of [1.3, 1.66]) p.cylinder('meter-hinge', dark, 0.009, 0.045, [-0.19, hy, 0.142])
  p.cylinder('meter-lock-cam', metal, 0.012, 0.018, [0.16, 1.48, 0.15], [Math.PI / 2, 0, 0])
  p.cylinder('lead-seal', mat('orange'), 0.011, 0.008, [0.16, 1.44, 0.154], [Math.PI / 2, 0, 0])
  p.box('meter-label', label('СЧЁТЧИК · КВАРТИРА 3'), [0.32, 0.062, 0.008], [0, 1.66, 0.152])
  p.box('meter-window', mat('glass'), [0.18, 0.11, 0.012], [0, 1.52, 0.15])
  p.box('meter-dial', dark, [0.16, 0.08, 0.01], [0, 1.52, 0.138])
  p.cylinder('meter-disc', metal, 0.035, 0.006, [0, 1.5, 0.141])
  p.box('meter-breaker-a', mat('orange'), [0.035, 0.055, 0.02], [-0.06, 1.34, 0.148])
  p.box('meter-breaker-b', dark, [0.035, 0.055, 0.02], [0.02, 1.34, 0.148])
  p.box('meter-breaker-c', dark, [0.035, 0.055, 0.02], [0.08, 1.34, 0.148])
  p.cylinder('conduit-up', metal, 0.016, 1.44, [-0.1, 2.47, 0.03])
  p.cylinder('conduit-down', metal, 0.014, 1.2, [-0.1, 0.6, 0.03])
  for (const cy of [0.45, 0.95, 2.05, 2.75]) {
    p.box('conduit-clamp', dark, [0.048, 0.018, 0.036], [-0.1, cy, 0.025])
  }

  // Кнопка дверного звонка справа от щитка прямо у дверного наличника квартиры + кабельная подводка
  p.beam('bell-wire', metal, [0.21, 1.38, 0.008], [0.34, 1.38, 0.008], 0.005)
  p.round('bell-housing', dark, [0.064, 0.1, 0.024], [0.34, 1.38, 0.012], 0.006)
  p.cylinder('bell-button', mat('orange'), 0.016, 0.018, [0.34, 1.38, 0.025], [Math.PI / 2, 0, 0])

  batchStaticAssembly(p.g)
  return p.g
}
