import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, linen, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

/** Кухонный блок квартиры: двухкамерный холодильник, тумба-мойка, сушилка посуды, застеклённый шкафчик и вытяжка. */
export function buildKitchenUnit() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // 1) Двухкамерный бытовой холодильник (северный фланг у стены санузла, локально x = +1.12 при ry = +π/2)
  p.round('fridge-body', enamel, [0.6, 1.56, 0.58], [1.12, 0.81, 0], 0.02)
  for (const [fx, fz] of [
    [0.88, -0.22],
    [1.36, -0.22],
    [0.88, 0.22],
    [1.36, 0.22],
  ]) {
    p.cylinder('fridge-foot', dark, 0.024, 0.03, [fx, 0.015, fz])
  }
  p.round('fridge-lower-door', enamel, [0.58, 0.98, 0.032], [1.12, 0.54, 0.3], 0.012)
  p.round('fridge-freezer-door', enamel, [0.58, 0.48, 0.032], [1.12, 1.31, 0.3], 0.012)
  p.box('fridge-gasket', dark, [0.58, 0.018, 0.034], [1.12, 1.05, 0.3])
  p.box('fridge-toe-grille', dark, [0.54, 0.045, 0.02], [1.12, 0.05, 0.295])
  p.box('fridge-handle-low', metal, [0.024, 0.28, 0.038], [0.88, 0.84, 0.33])
  p.box('fridge-handle-top', metal, [0.024, 0.18, 0.038], [0.88, 1.24, 0.33])
  p.box('fridge-memo', linen, [0.13, 0.15, 0.005], [1.16, 1.34, 0.319], [0, 0, -0.07])
  p.cylinder('fridge-magnet-a', mat('orange'), 0.014, 0.008, [1.12, 1.4, 0.323], [Math.PI / 2, 0, 0])
  p.cylinder('fridge-magnet-b', mat('green'), 0.012, 0.008, [1.2, 1.39, 0.323], [Math.PI / 2, 0, 0])
  // Лоток с сухим пайком и термос на крыше холодильника
  p.round('fridge-top-basket', wood, [0.34, 0.12, 0.28], [1.08, 1.65, -0.02], 0.015)
  p.cylinder('thermos-flask', metal, 0.046, 0.24, [1.32, 1.71, 0.04])
  p.cylinder('thermos-cup', mat('rust'), 0.048, 0.055, [1.32, 1.84, 0.04])

  // 2) Кухонная рабочая тумба со столешницей, цоколем и врезной мойкой (центр x = 0)
  p.box('counter-plinth', dark, [1.32, 0.08, 0.5], [0, 0.04, -0.02])
  p.box('counter-cabinet', wood, [1.36, 0.76, 0.56], [0, 0.45, -0.01])
  for (const dx of [-0.44, 0, 0.44]) {
    p.box('cabinet-door', wood, [0.41, 0.68, 0.022], [dx, 0.44, 0.28])
    p.box('cabinet-drawer-line', dark, [0.41, 0.008, 0.025], [dx, 0.68, 0.282])
    p.box('cabinet-knob', metal, [0.02, 0.09, 0.024], [dx + (dx < 0 ? 0.15 : -0.15), 0.56, 0.3])
  }
  p.round('countertop', linen, [1.42, 0.042, 0.61], [0, 0.85, 0], 0.01)
  // Врезная мойка, двухвентильный смеситель, ситечко и губка
  p.box('sink-rim', metal, [0.54, 0.02, 0.43], [-0.34, 0.872, -0.02])
  p.box('sink-basin', dark, [0.44, 0.016, 0.34], [-0.34, 0.878, -0.02])
  p.cylinder('sink-strainer', metal, 0.032, 0.008, [-0.34, 0.885, -0.04])
  p.cylinder('faucet-stem', metal, 0.016, 0.22, [-0.34, 0.98, -0.2])
  p.beam('faucet-spout', metal, [-0.34, 1.08, -0.2], [-0.34, 1.05, -0.05], 0.012)
  p.cylinder('faucet-tap-cold', mat('green'), 0.018, 0.026, [-0.41, 0.9, -0.2])
  p.cylinder('faucet-tap-hot', mat('orange'), 0.018, 0.026, [-0.27, 0.9, -0.2])
  p.cylinder('dish-soap', mat('green'), 0.032, 0.14, [-0.55, 0.94, -0.18])
  p.round('kitchen-sponge', mat('orange'), [0.085, 0.03, 0.058], [-0.14, 0.886, -0.17], 0.008)

  // Разделочная доска с ножом и деревянная хлебница на правой половине столешницы
  p.round('cutting-board', wood, [0.3, 0.02, 0.22], [0.16, 0.88, 0.05], 0.008)
  p.box('knife-blade', metal, [0.14, 0.004, 0.028], [0.14, 0.894, 0.04], [0, 0.22, 0])
  p.box('knife-handle', dark, [0.09, 0.014, 0.022], [0.24, 0.896, 0.06], [0, 0.22, 0])
  p.round('breadbox', wood, [0.34, 0.18, 0.24], [0.5, 0.96, -0.1], 0.035)
  p.box('breadbox-handle', metal, [0.08, 0.014, 0.02], [0.5, 0.95, 0.03])

  // 3) Плиточный фартук, рейлинг с кухонной утварью и сушилка для тарелок над мойкой
  p.box('kitchen-backsplash', mat('castConcrete'), [2.18, 0.6, 0.018], [-0.38, 1.16, -0.28])
  p.box('utensil-rail', metal, [1.14, 0.014, 0.02], [-0.04, 1.32, -0.25])
  p.box('dish-towel', mat('cloth'), [0.18, 0.26, 0.024], [-0.52, 1.17, -0.24])
  // Половник, лопатка и прихватка на рейлинге
  p.beam('ladle-stem', metal, [-0.18, 1.31, -0.24], [-0.18, 1.08, -0.24], 0.005)
  p.cylinder('ladle-cup', metal, 0.035, 0.026, [-0.18, 1.07, -0.225], [Math.PI / 2, 0, 0])
  p.beam('spatula-stem', metal, [-0.04, 1.31, -0.24], [-0.04, 1.1, -0.24], 0.005)
  p.box('spatula-head', dark, [0.055, 0.075, 0.008], [-0.04, 1.08, -0.24])
  p.round('oven-mitt', mat('rust'), [0.13, 0.16, 0.025], [0.12, 1.21, -0.24], 0.02)

  // Настенная проволочная сушилка с тарелками над мойкой
  p.box('dish-rack-frame', metal, [0.46, 0.02, 0.22], [-0.34, 1.38, -0.17])
  for (let i = 0; i < 5; i++) {
    p.cylinder('drying-plate', enamel, 0.095, 0.012, [-0.48 + i * 0.07, 1.46, -0.17], [0, 0, Math.PI / 2 - 0.1])
  }

  // 4) Навесной посудный шкафчик с видимой сквозь стекло посудой и открытая полка со специями
  p.box('wall-cupboard', wood, [1.34, 0.62, 0.32], [0, 1.82, -0.13])
  p.box('cupboard-mid-shelf', wood, [1.28, 0.02, 0.26], [0, 1.8, -0.13])
  // Посуда и припасы внутри застеклённого шкафчика
  p.cylinder('cupboard-plates', enamel, 0.11, 0.06, [-0.36, 1.56, -0.11])
  p.cylinder('cupboard-bowls', enamel, 0.08, 0.07, [-0.16, 1.57, -0.12])
  p.cylinder('cupboard-mug-a', mat('orange'), 0.036, 0.08, [0.2, 1.85, -0.1])
  p.cylinder('cupboard-mug-b', enamel, 0.036, 0.08, [0.32, 1.85, -0.11])
  p.box('tea-tin', mat('rust'), [0.1, 0.13, 0.09], [0.46, 1.88, -0.12])
  p.box('grain-box', mat('green'), [0.13, 0.16, 0.1], [-0.34, 1.9, -0.12])
  for (const dx of [-0.33, 0.33]) {
    p.box('cupboard-door-frame', wood, [0.63, 0.58, 0.022], [dx, 1.82, 0.04])
    p.box('cupboard-glass', mat('glass'), [0.46, 0.42, 0.01], [dx, 1.82, 0.048])
    p.box('cupboard-handle', metal, [0.018, 0.1, 0.024], [dx + (dx < 0 ? 0.24 : -0.24), 1.66, 0.06])
  }
  p.box('spice-shelf', wood, [0.58, 0.024, 0.18], [0.34, 1.4, -0.2])
  for (const [jx, col] of [
    [0.14, 'orange'],
    [0.28, 'rust'],
    [0.42, 'green'],
    [0.54, 'cloth'],
  ] as const) {
    p.cylinder('canister', mat(col), 0.042, 0.12, [jx, 1.47, -0.19])
    p.cylinder('canister-lid', metal, 0.044, 0.018, [jx, 1.535, -0.19])
  }

  // 5) Вытяжной зонт над плитой (плита стоит на южном фланге x = -1.18 при ry = +π/2), воздуховод в стену санузла и чайник с носиком
  p.box('range-hood', metal, [0.78, 0.14, 0.56], [-1.18, 1.68, -0.02])
  p.box('hood-filter-mesh', dark, [0.66, 0.014, 0.42], [-1.18, 1.608, -0.02])
  for (const bx of [-1.26, -1.2, -1.14]) {
    p.box('hood-btn', dark, [0.024, 0.018, 0.014], [bx, 1.66, 0.265])
  }
  p.box('hood-chimney', metal, [0.24, 0.72, 0.22], [-1.18, 2.1, -0.16])
  p.box('vent-duct', metal, [2.86, 0.18, 0.2], [0.14, 2.52, -0.18])
  p.box('vent-wall-collar', dark, [0.03, 0.24, 0.26], [1.55, 2.52, -0.18])
  p.cylinder('kettle-body', enamel, 0.1, 0.13, [-1.18, 1.0, 0.06])
  p.cylinder('kettle-lid', dark, 0.055, 0.025, [-1.18, 1.075, 0.06])
  p.beam('kettle-spout', enamel, [-1.18, 1.0, 0.14], [-1.18, 1.09, 0.21], 0.016, 0.7)
  p.box('kettle-handle', dark, [0.024, 0.08, 0.13], [-1.18, 1.11, 0.06])

  batchStaticAssembly(p.g)
  return p.g
}
