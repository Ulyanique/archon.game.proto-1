import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

/** Детализация кухонной плиты Квартиры №3: духовка со смотровым окном, ручки конфорок, сковорода и стык с вытяжкой. */
export function buildStoveDetails() {
  const p = new Parts()
  const dark = mat('dark')

  // Переходной патрубок от штатной трубы печи (0.2, 1.45, -0.25) вплотную в зонт вытяжки (y = 1.62)
  p.cylinder('flue-extension', metal, 0.06, 0.22, [0.2, 1.54, -0.25])
  p.cylinder('flue-hood-collar', dark, 0.085, 0.028, [0.2, 1.61, -0.25])

  // Панель управления с поворотными переключателями и индикатором сети (фасад +Z)
  p.box('control-fascia', enamel, [0.76, 0.11, 0.02], [0, 0.81, 0.355])
  for (const kx of [-0.26, -0.12, 0.12, 0.26]) {
    p.cylinder('burner-knob-base', dark, 0.02, 0.014, [kx, 0.81, 0.37], [Math.PI / 2, 0, 0])
    p.box('burner-knob-grip', metal, [0.008, 0.028, 0.016], [kx, 0.81, 0.38])
  }
  p.cylinder('power-lamp', mat('orange'), 0.01, 0.012, [0, 0.81, 0.37], [Math.PI / 2, 0, 0])

  // Дверца духового шкафа с жаропрочным стеклом, термометром и хромированной ручкой
  p.round('oven-door', dark, [0.68, 0.5, 0.026], [0, 0.44, 0.362], 0.012)
  p.box('oven-window-frame', metal, [0.5, 0.28, 0.012], [0, 0.43, 0.374])
  p.box('oven-window-glass', mat('glass'), [0.44, 0.22, 0.008], [0, 0.43, 0.379])
  p.ring('oven-thermometer', metal, 0.024, [0, 0.51, 0.381])
  p.box('oven-handle-bar', metal, [0.56, 0.022, 0.022], [0, 0.64, 0.402])
  for (const hx of [-0.22, 0.22]) {
    p.box('oven-handle-post', dark, [0.024, 0.024, 0.034], [hx, 0.64, 0.382])
  }
  p.box('warming-drawer', dark, [0.68, 0.11, 0.02], [0, 0.11, 0.358])

  // Чугунная сковорода с деревянной ручкой на передней конфорке
  p.cylinder('skillet-pan', dark, 0.13, 0.036, [-0.17, 0.988, 0.14])
  p.cylinder('skillet-inner', mat('rubber'), 0.115, 0.012, [-0.17, 1.004, 0.14])
  p.beam('skillet-handle', mat('wood'), [-0.06, 1.0, 0.18], [0.09, 1.02, 0.24], 0.014)

  batchStaticAssembly(p.g)
  return p.g
}
