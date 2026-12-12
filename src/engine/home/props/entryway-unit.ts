import { Parts, batchStaticAssembly } from '../../assemblies'
import { metal } from '../../assemblies/resources'
import { mat } from '../../materials'

/** Прихожая у входной двери: обувница с ботинками и ложкой, зонт, реечная вешалка с курткой, шарфом и шапками. */
export function buildEntrywayUnit() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')
  const jacket = mat('green')
  const scarf = mat('rust')

  // Обувная тумба-скамья и резиновый поддон для уличной грязи
  p.round('shoe-bench-top', wood, [1.06, 0.04, 0.34], [0, 0.44, 0], 0.012)
  p.box('shoe-rack-shelf', metal, [0.96, 0.018, 0.26], [0, 0.16, 0])
  p.box('boot-drip-tray', mat('rubber'), [0.46, 0.016, 0.28], [-0.18, 0.008, 0.02])
  for (const sx of [-0.48, 0.48]) {
    p.box('shoe-side', wood, [0.036, 0.44, 0.3], [sx, 0.22, 0])
  }
  // Пара походных ботинок на нижней полке и домашние тапки рядом
  for (const bx of [-0.26, -0.08]) {
    p.round('boot-sole', mat('rubber'), [0.1, 0.028, 0.24], [bx, 0.185, 0.02], 0.008)
    p.round('boot-shaft', dark, [0.092, 0.13, 0.12], [bx, 0.26, -0.03], 0.015)
    p.round('boot-toe', dark, [0.092, 0.068, 0.13], [bx, 0.215, 0.07], 0.018)
  }
  for (const sx of [0.18, 0.33]) {
    p.round('slipper-sole', mat('cloth'), [0.088, 0.024, 0.21], [sx, 0.014, 0.22], 0.01)
    p.round('slipper-vamp', scarf, [0.084, 0.032, 0.1], [sx, 0.032, 0.19], 0.012)
  }
  // Рожок для обуви и сложенный зонт-трость у правого торца тумбы
  p.box('shoehorn', metal, [0.026, 0.32, 0.01], [0.51, 0.28, 0.06], [0, 0, 0.06])
  p.cylinder('umbrella-cane', dark, 0.026, 0.68, [0.54, 0.36, -0.06], [0.06, 0, -0.08])
  p.cylinder('umbrella-tip', metal, 0.006, 0.08, [0.51, 0.04, -0.08])
  p.box('umbrella-handle', wood, [0.07, 0.022, 0.022], [0.56, 0.71, -0.04])

  // Стеновые деревянные рейки вешалки и верхняя полка для головных уборов
  for (let i = -2; i <= 2; i++) {
    p.box('coat-slat', wood, [0.11, 1.32, 0.02], [i * 0.2, 1.14, -0.14])
  }
  p.box('slat-crossbar-low', wood, [0.98, 0.05, 0.016], [0, 0.62, -0.148])
  p.box('hat-shelf', wood, [1.06, 0.032, 0.25], [0, 1.78, -0.04])
  p.box('hat-shelf-bracket-l', metal, [0.02, 0.14, 0.18], [-0.44, 1.7, -0.06])
  p.box('hat-shelf-bracket-r', metal, [0.02, 0.14, 0.18], [0.44, 1.7, -0.06])
  p.box('hook-rail', metal, [0.96, 0.04, 0.022], [0, 1.56, -0.12])
  for (const hx of [-0.36, -0.12, 0.12, 0.36]) {
    p.box('coat-hook', metal, [0.016, 0.065, 0.048], [hx, 1.55, -0.09])
    p.cylinder('hook-tip', metal, 0.01, 0.016, [hx, 1.58, -0.068], [Math.PI / 2, 0, 0])
  }

  // Висящая дорожная куртка с воротником и накладными карманами, шарф, кепка и дорожная сумка на полке
  p.round('field-jacket-body', jacket, [0.35, 0.68, 0.11], [-0.24, 1.18, -0.05], 0.025)
  p.round('field-jacket-collar', dark, [0.18, 0.08, 0.1], [-0.24, 1.52, -0.05], 0.02)
  p.box('jacket-pocket-l', jacket, [0.1, 0.12, 0.025], [-0.32, 1.02, 0.01])
  p.box('jacket-pocket-r', jacket, [0.1, 0.12, 0.025], [-0.16, 1.02, 0.01])
  p.box('field-jacket-sleeve-l', jacket, [0.095, 0.54, 0.095], [-0.42, 1.19, -0.04], [0, 0, 0.12])
  p.box('field-jacket-sleeve-r', jacket, [0.095, 0.54, 0.095], [-0.06, 1.19, -0.04], [0, 0, -0.1])
  p.round('scarf', scarf, [0.14, 0.46, 0.06], [0.12, 1.29, -0.06], 0.02)
  p.cylinder('field-cap', dark, 0.11, 0.08, [0.24, 1.84, -0.02])
  p.box('cap-visor', dark, [0.16, 0.012, 0.09], [0.24, 1.81, 0.08], [0.15, 0, 0])
  p.round('knit-beanie', mat('orange'), [0.18, 0.11, 0.18], [-0.22, 1.85, -0.02], 0.045)

  batchStaticAssembly(p.g)
  return p.g
}
