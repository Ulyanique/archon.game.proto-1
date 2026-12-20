import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

/** Настенное зеркало в фигурной раме, полочка с ключами/жетоном и выключатель с трубкой проводки до потолка. */
export function buildEntryMirrorAndSwitch() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // Зеркало в деревянной раме с карнизом и полочкой
  p.box('mirror-backing', wood, [0.52, 0.8, 0.024], [0, 1.38, 0])
  p.box('mirror-crown', wood, [0.56, 0.036, 0.04], [0, 1.79, 0.008])
  p.box('mirror-glass', mat('glass'), [0.42, 0.7, 0.01], [0, 1.38, 0.015])
  p.round('key-ledge', wood, [0.54, 0.03, 0.12], [0, 0.96, 0.05], 0.008)
  p.ring('key-ring', metal, 0.026, [-0.12, 0.982, 0.06], [Math.PI / 2, 0, 0])
  p.box('key-blade-a', metal, [0.042, 0.006, 0.012], [-0.08, 0.982, 0.065], [0, 0.25, 0])
  p.box('key-tag', mat('orange'), [0.052, 0.01, 0.028], [-0.15, 0.982, 0.07], [0, -0.35, 0])
  p.box('pocket-comb', dark, [0.12, 0.008, 0.03], [0.12, 0.98, 0.055], [0, 0.15, 0])

  // Двухклавишный выключатель (прихожая + люстра) и стальной кабель-канал в распаечную коробку и к потолку
  p.round('light-switch-plate', enamel, [0.09, 0.09, 0.016], [-0.42, 1.02, 0.008], 0.006)
  p.box('switch-rocker-l', dark, [0.022, 0.048, 0.014], [-0.433, 1.02, 0.018], [0.18, 0, 0])
  p.box('switch-rocker-r', dark, [0.022, 0.048, 0.014], [-0.407, 1.02, 0.018], [-0.12, 0, 0])
  p.beam('switch-conduit-low', metal, [-0.42, 1.065, 0.009], [-0.42, 2.42, 0.009], 0.007)
  p.cylinder('junction-box', enamel, 0.048, 0.026, [-0.42, 2.45, 0.013], [Math.PI / 2, 0, 0])
  p.beam('switch-conduit-top', metal, [-0.42, 2.49, 0.009], [-0.42, 3.16, 0.009], 0.007)

  batchStaticAssembly(p.g)
  return p.g
}
