import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, linen, metal, screenMat } from '../../assemblies/resources'
import { label } from '../../assemblies/label'
import { mat } from '../../materials'

/** Двухместный домашний диван с пледом, приставной столик с радиоприёмником/наушниками и настенная схема сектора. */
export function buildLivingSofaAndTable() {
  const p = new Parts()
  const wood = mat('wood')
  const cloth = mat('cloth')
  const dark = mat('dark')

  // Диван-кушетка (ширина 1.66, глубина 0.76, фасад смотрит в +Z локально)
  p.box('sofa-base', wood, [1.62, 0.14, 0.72], [0, 0.2, 0])
  for (const sx of [-0.78, 0.78]) {
    p.round('sofa-armrest', wood, [0.09, 0.56, 0.74], [sx, 0.34, 0], 0.02)
    for (const sz of [-0.3, 0.3]) p.box('sofa-leg', dark, [0.05, 0.14, 0.05], [sx * 0.94, 0.07, sz])
  }
  p.round('sofa-seat-l', cloth, [0.74, 0.16, 0.64], [-0.38, 0.34, 0.03], 0.03)
  p.round('sofa-seat-r', cloth, [0.74, 0.16, 0.64], [0.38, 0.34, 0.03], 0.03)
  p.round('sofa-backrest-l', cloth, [0.74, 0.44, 0.16], [-0.38, 0.6, -0.26], 0.035)
  p.round('sofa-backrest-r', cloth, [0.74, 0.44, 0.16], [0.38, 0.6, -0.26], 0.035)
  // Перекинутый через правый подлокотник шерстяной плед и диванные подушки
  p.round('draped-blanket-top', mat('rust'), [0.22, 0.04, 0.52], [0.74, 0.63, 0.02], 0.015)
  p.round('draped-blanket-hang', mat('rust'), [0.045, 0.34, 0.48], [0.84, 0.47, 0.02], 0.015)
  p.box('throw-pillow-a', mat('orange'), [0.3, 0.26, 0.1], [-0.54, 0.54, -0.14], [0.1, 0.22, -0.12])
  p.box('throw-pillow-b', mat('green'), [0.28, 0.24, 0.1], [0.48, 0.53, -0.14], [0.1, -0.2, 0.1])

  // Схема сектора в деревянной раме на южной стене прямо над спинкой дивана
  p.box('wall-map-frame', wood, [0.96, 0.62, 0.024], [0, 1.56, -0.42])
  p.box('wall-map-sheet', linen, [0.86, 0.52, 0.012], [0, 1.56, -0.405])
  p.box('wall-map-header', label('ПРИЁМНАЯ-9 · СХЕМА СЕКТОРА'), [0.68, 0.09, 0.008], [0, 1.74, -0.398])
  p.beam('map-route-line-a', mat('orange'), [-0.32, 1.52, -0.396], [0.08, 1.6, -0.396], 0.006)
  p.beam('map-route-line-b', mat('rust'), [0.08, 1.6, -0.396], [0.34, 1.44, -0.396], 0.006)
  p.cylinder('map-pin-hub', mat('green'), 0.016, 0.01, [-0.18, 1.55, -0.395], [Math.PI / 2, 0, 0])
  p.cylinder('map-pin-obj', mat('orange'), 0.016, 0.01, [0.34, 1.44, -0.395], [Math.PI / 2, 0, 0])

  // Приставной столик у восточной стены (локально x = -0.82, z = 0.8)
  const tx = -0.82
  const tz = 0.8
  p.round('side-table-top', wood, [0.48, 0.034, 0.48], [tx, 0.54, tz], 0.01)
  p.box('side-table-shelf', wood, [0.38, 0.022, 0.38], [tx, 0.2, tz])
  for (const lx of [-0.19, 0.19]) {
    for (const lz of [-0.19, 0.19]) {
      p.box('side-table-leg', wood, [0.034, 0.52, 0.034], [tx + lx, 0.26, tz + lz])
    }
  }
  // Ламповый радиоприёмник с ручками настройки, наушники радиста, кружка и стопка книг
  p.round('radio-case', wood, [0.27, 0.16, 0.14], [tx - 0.02, 0.635, tz - 0.06], 0.015)
  p.box('radio-grille', cloth, [0.14, 0.095, 0.012], [tx - 0.07, 0.635, tz + 0.012])
  p.box('radio-dial', screenMat, [0.082, 0.036, 0.012], [tx + 0.055, 0.66, tz + 0.012])
  p.cylinder('radio-knob-a', dark, 0.015, 0.018, [tx + 0.035, 0.61, tz + 0.018], [Math.PI / 2, 0, 0])
  p.cylinder('radio-knob-b', dark, 0.015, 0.018, [tx + 0.078, 0.61, tz + 0.018], [Math.PI / 2, 0, 0])
  p.cylinder('radio-antenna', metal, 0.004, 0.36, [tx - 0.11, 0.88, tz - 0.1], [0, 0, -0.18])
  // Лежащие на столике наушники и эмалированная кружка
  p.ring('headphone-band', metal, 0.065, [tx + 0.08, 0.568, tz + 0.13], [Math.PI / 2, 0, 0.4])
  p.cylinder('headphone-cup-l', dark, 0.028, 0.022, [tx + 0.02, 0.572, tz + 0.15])
  p.cylinder('headphone-cup-r', dark, 0.028, 0.022, [tx + 0.13, 0.572, tz + 0.16])
  p.cylinder('tea-mug', enamel, 0.036, 0.075, [tx - 0.14, 0.595, tz + 0.13])
  p.box('book-stack-a', mat('rust'), [0.19, 0.034, 0.14], [tx + 0.03, 0.23, tz], [0, -0.12, 0])
  p.box('book-stack-b', dark, [0.17, 0.03, 0.13], [tx + 0.03, 0.262, tz], [0, 0.08, 0])
  p.box('book-stack-c', mat('green'), [0.16, 0.026, 0.12], [tx + 0.02, 0.29, tz], [0, -0.04, 0])

  batchStaticAssembly(p.g)
  return p.g
}
