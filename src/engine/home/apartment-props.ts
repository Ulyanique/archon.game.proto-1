import { Parts, batchStaticAssembly } from '../assemblies'
import { label } from '../assemblies/label'
import { enamel, linen, metal, screenMat } from '../assemblies/resources'
import { mat } from '../materials'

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

/** Внутреннее оснащение Санузла Квартиры №3: стояк и разводка труб, унитаз, душ со шлангом/полочкой/трапиком, зеркало и быт. */
export function buildBathroomFixtures() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // 1) Общедомовой стояк ХВС/ГВС и канализации от пола до потолка в северо-западном углу (-0.95, -1.12) + хомуты и разводка
  p.cylinder('sewer-riser', dark, 0.055, 3.16, [-0.95, 1.58, -1.12])
  p.cylinder('sewer-socket-mid', dark, 0.068, 0.09, [-0.95, 0.26, -1.12])
  p.cylinder('cold-water-riser', metal, 0.022, 3.16, [-0.78, 1.58, -1.16])
  p.cylinder('hot-water-riser', mat('rust'), 0.022, 3.16, [-0.66, 1.58, -1.16])
  for (const cy of [0.65, 1.85, 2.85]) {
    p.box('riser-wall-clamp', dark, [0.42, 0.026, 0.08], [-0.8, cy, -1.19])
  }
  p.cylinder('shutoff-valve-cold', mat('green'), 0.036, 0.02, [-0.78, 1.18, -1.1], [Math.PI / 2, 0, 0])
  p.cylinder('shutoff-valve-hot', mat('orange'), 0.036, 0.02, [-0.66, 1.32, -1.1], [Math.PI / 2, 0, 0])
  // Горизонтальная разводка воды по северной и восточной стенам к бачку унитаза, душу и раковине
  p.beam('pipe-cold-north', metal, [-0.78, 0.54, -1.16], [1.08, 0.54, -1.16], 0.013)
  p.beam('pipe-hot-north', mat('rust'), [-0.66, 0.62, -1.16], [1.08, 0.62, -1.16], 0.013)
  p.beam('pipe-wc-feed', metal, [-0.18, 0.54, -1.16], [-0.18, 0.64, -1.08], 0.01)
  p.beam('pipe-cold-east', metal, [1.08, 0.54, -1.16], [1.08, 0.54, 0.58], 0.013)
  p.beam('pipe-hot-east', mat('rust'), [1.08, 0.62, -1.16], [1.08, 0.62, 0.58], 0.013)
  p.beam('sewer-branch-wc', dark, [-0.95, 0.22, -1.12], [-0.02, 0.22, -1.02], 0.042)
  // Эмалированное хозяйственное ведро в углу под вентилями
  p.beam('utility-bucket', enamel, [-0.84, 0.01, -0.78], [-0.84, 0.26, -0.78], 0.12, 1.18)
  p.ring('bucket-bail', metal, 0.12, [-0.84, 0.26, -0.78], [0.4, 0, 0])

  // 2) Керамический компакт-унитаз у северной стены, бумагодержатель и ёршик
  p.cylinder('wc-pedestal', enamel, 0.14, 0.38, [-0.02, 0.19, -0.88])
  p.cylinder('wc-bowl', enamel, 0.2, 0.14, [-0.02, 0.38, -0.82])
  p.round('wc-cistern', enamel, [0.38, 0.36, 0.18], [-0.02, 0.62, -1.08], 0.02)
  p.round('wc-lid', enamel, [0.36, 0.028, 0.42], [-0.02, 0.46, -0.82], 0.012)
  p.cylinder('wc-flush-btn', metal, 0.024, 0.02, [-0.02, 0.81, -1.08])
  p.box('paper-holder', metal, [0.12, 0.08, 0.09], [-0.34, 0.64, -0.95])
  p.cylinder('paper-roll', linen, 0.05, 0.1, [-0.34, 0.62, -0.94], [0, 0, Math.PI / 2])
  p.cylinder('wc-brush-cup', enamel, 0.055, 0.15, [0.22, 0.08, -1.04])
  p.beam('wc-brush-handle', metal, [0.22, 0.14, -1.04], [0.22, 0.38, -1.04], 0.008)

  // 3) Угловой душевой поддон с деревянным трапиком, смесителем, гибким шлангом, полочкой и шторкой на кольцах
  p.round('shower-tray', enamel, [0.88, 0.1, 0.88], [0.69, 0.05, -0.8], 0.02)
  p.box('shower-basin', mat('castConcrete'), [0.76, 0.02, 0.76], [0.69, 0.102, -0.8])
  for (let i = -2; i <= 2; i++) {
    p.box('duckboard-slat', wood, [0.62, 0.014, 0.06], [0.69, 0.114, -0.8 + i * 0.12])
  }
  p.cylinder('shower-drain', metal, 0.045, 0.01, [0.69, 0.112, -0.8])
  p.cylinder('shower-riser-bar', metal, 0.012, 1.15, [1.08, 1.48, -0.8])
  p.round('shower-mixer', metal, [0.085, 0.065, 0.2], [1.06, 1.05, -0.8], 0.012)
  p.beam('shower-hose-a', metal, [1.05, 1.02, -0.74], [1.04, 0.78, -0.68], 0.008)
  p.beam('shower-hose-b', metal, [1.04, 0.78, -0.68], [1.06, 1.42, -0.76], 0.008)
  p.box('shower-head-arm', metal, [0.24, 0.02, 0.02], [0.96, 2.02, -0.8])
  p.cylinder('shower-head', metal, 0.07, 0.024, [0.84, 2.0, -0.8])
  // Угловая полочка с шампунем и гелем
  p.box('shower-caddy', metal, [0.22, 0.024, 0.22], [0.99, 1.32, -1.06])
  p.cylinder('shampoo-bottle', mat('orange'), 0.028, 0.14, [1.01, 1.4, -1.08])
  p.cylinder('soap-bottle', mat('green'), 0.026, 0.11, [0.94, 1.385, -1.02])
  // Карниз, кольца и отодвинутая шторка + коврик у выхода из душа
  p.box('curtain-rod-x', metal, [0.88, 0.018, 0.018], [0.7, 2.08, -0.38])
  p.box('curtain-rod-z', metal, [0.018, 0.018, 0.88], [0.27, 2.08, -0.8])
  for (let i = 0; i < 5; i++) {
    p.ring('curtain-ring', metal, 0.02, [0.3 + i * 0.06, 2.08, -0.38], [0, Math.PI / 2, 0])
  }
  p.box('shower-curtain', linen, [0.28, 1.88, 0.045], [0.4, 1.1, -0.38])
  p.round('bath-mat', mat('cloth'), [0.58, 0.014, 0.38], [0.58, 0.008, -0.1], 0.006)

  // 4) Настенное зеркало со светильником, мыльницей, зубными щётками и полотенцем для рук у умывальника
  p.box('bath-mirror-frame', metal, [0.022, 0.6, 0.48], [1.1, 1.38, 0.58])
  p.box('bath-mirror-glass', mat('glass'), [0.01, 0.52, 0.4], [1.086, 1.38, 0.58])
  p.round('mirror-sconce', enamel, [0.06, 0.055, 0.28], [1.06, 1.74, 0.58], 0.018)
  p.box('bath-shelf', mat('glass'), [0.12, 0.014, 0.46], [1.04, 1.05, 0.58])
  p.cylinder('tooth-cup', enamel, 0.032, 0.09, [1.04, 1.1, 0.44])
  p.beam('toothbrush-a', mat('orange'), [1.04, 1.11, 0.44], [1.02, 1.2, 0.42], 0.005)
  p.beam('toothbrush-b', mat('green'), [1.04, 1.11, 0.44], [1.05, 1.19, 0.46], 0.005)
  p.round('soap-dish', enamel, [0.075, 0.018, 0.105], [1.04, 1.065, 0.68], 0.008)
  p.round('soap-bar', mat('orange'), [0.05, 0.022, 0.075], [1.04, 1.08, 0.68], 0.01)
  p.box('hand-towel', linen, [0.035, 0.34, 0.18], [1.07, 0.92, 0.94])

  // 5) Водяной полотенцесушитель с банным полотенцем и вытяжная решётка под потолком
  for (const ry of [1.12, 1.32, 1.52]) {
    p.box('towel-rail', metal, [0.022, 0.022, 0.48], [-1.08, ry, 0.25])
  }
  p.beam('towel-riser-n', metal, [-1.08, 1.08, 0.02], [-1.08, 1.56, 0.02], 0.014)
  p.beam('towel-riser-s', metal, [-1.08, 1.08, 0.48], [-1.08, 1.56, 0.48], 0.014)
  p.round('bath-towel', mat('orange'), [0.045, 0.46, 0.34], [-1.05, 1.06, 0.25], 0.012)
  p.box('bath-exhaust-grille', enamel, [0.24, 0.18, 0.024], [-0.46, 2.55, -1.16])

  batchStaticAssembly(p.g)
  return p.g
}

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

/** Домашние карниз с кольцами и собранные по бокам тканевые портьеры с тюлем для окна квартиры. */
export function buildWindowCurtains(winWidth = 1.5) {
  const p = new Parts()
  const cloth = mat('cloth')
  const tie = mat('rust')

  const rodW = winWidth + 0.42
  p.box('curtain-rod', metal, [rodW, 0.022, 0.022], [0, 2.44, 0.075])
  for (const sx of [-rodW / 2, rodW / 2]) {
    p.cylinder('rod-finial', metal, 0.026, 0.036, [sx, 2.44, 0.075], [0, 0, Math.PI / 2])
    p.box('rod-bracket', metal, [0.02, 0.032, 0.075], [sx * 0.86, 2.44, 0.038])
  }
  for (const side of [-1, 1]) {
    const cx = side * (winWidth / 2 + 0.04)
    for (let r = -1; r <= 1; r++) {
      p.ring('drape-ring', metal, 0.018, [cx + r * 0.07, 2.44, 0.075], [0, Math.PI / 2, 0])
    }
    p.round('drape-upper', cloth, [0.29, 0.82, 0.05], [cx, 2.01, 0.07], 0.02)
    p.round('drape-lower', cloth, [0.25, 0.7, 0.05], [cx + side * 0.02, 1.28, 0.07], 0.02)
    p.box('drape-tieback', tie, [0.27, 0.036, 0.058], [cx + side * 0.01, 1.62, 0.074])
  }

  batchStaticAssembly(p.g)
  return p.g
}

/** Документы и сервировка на обеденно-рабочем столе: дорожка, Ордер №3-В с зажимом, очки, заварник и миска. */
export function buildTableOrderProps() {
  const p = new Parts()
  const dark = mat('dark')

  // Льняная настольная дорожка по центру столешницы (высота table = 0.78 м)
  p.box('table-runner', mat('cloth'), [1.38, 0.006, 0.28], [0, 0.783, -0.02])
  // Папка Ордера постоя №3-В с прижимной планкой, листами и карандашом
  p.box('order-folder', mat('orange'), [0.33, 0.016, 0.24], [0.22, 0.792, 0.14], [0, 0.16, 0])
  p.box('order-sheet', linen, [0.28, 0.012, 0.195], [0.23, 0.804, 0.15], [0, 0.22, 0])
  p.box('folder-clip', metal, [0.09, 0.016, 0.028], [0.1, 0.808, 0.12], [0, 0.16, 0])
  p.box('pencil', dark, [0.16, 0.008, 0.008], [0.03, 0.79, 0.19], [0, -0.35, 0])
  // Очки в тонкой оправе рядом с бумагами (штатный лист лежит в -0.35, 0.1)
  p.ring('glasses-lens-l', metal, 0.022, [-0.18, 0.792, 0.18], [Math.PI / 2, 0, 0])
  p.ring('glasses-lens-r', metal, 0.022, [-0.125, 0.792, 0.19], [Math.PI / 2, 0, 0])
  p.beam('glasses-bridge', metal, [-0.16, 0.792, 0.183], [-0.145, 0.792, 0.186], 0.003)
  // Заварочный чайничек, миска и блюдце с галетами
  p.cylinder('teapot-body', mat('rust'), 0.068, 0.095, [0.36, 0.832, -0.16])
  p.cylinder('teapot-lid', dark, 0.042, 0.02, [0.36, 0.888, -0.16])
  p.beam('teapot-spout', mat('rust'), [0.36, 0.83, -0.1], [0.32, 0.875, -0.06], 0.011, 0.7)
  p.cylinder('tin-bowl', metal, 0.085, 0.048, [0.08, 0.808, -0.18])
  p.cylinder('saucer', enamel, 0.075, 0.012, [-0.16, 0.792, -0.16])
  p.round('ration-biscuit', mat('orange'), [0.065, 0.016, 0.055], [-0.16, 0.805, -0.16], 0.005)

  batchStaticAssembly(p.g)
  return p.g
}
