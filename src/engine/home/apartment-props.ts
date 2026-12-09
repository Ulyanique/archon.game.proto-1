import { Parts, batchStaticAssembly } from '../assemblies'
import { label } from '../assemblies/label'
import { enamel, linen, metal, screenMat } from '../assemblies/resources'
import { mat } from '../materials'

/** Прихожая у входной двери: обувница с ботинками, реечная вешалка с курткой и полкой для шапки. */
export function buildEntrywayUnit() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')
  const jacket = mat('green')
  const scarf = mat('rust')

  // Обувная тумба-скамья
  p.box('shoe-bench-top', wood, [1.04, 0.036, 0.32], [0, 0.44, 0])
  p.box('shoe-rack-shelf', metal, [0.96, 0.018, 0.26], [0, 0.16, 0])
  for (const sx of [-0.48, 0.48]) {
    p.box('shoe-side', wood, [0.036, 0.44, 0.3], [sx, 0.22, 0])
  }
  // Пара походных ботинок на нижней полке и домашние тапки рядом
  for (const bx of [-0.26, -0.08]) {
    p.box('boot-sole', mat('rubber'), [0.1, 0.025, 0.24], [bx, 0.185, 0.02])
    p.box('boot-shaft', dark, [0.092, 0.13, 0.12], [bx, 0.26, -0.03])
    p.box('boot-toe', dark, [0.092, 0.065, 0.12], [bx, 0.215, 0.07])
  }
  for (const sx of [0.2, 0.34]) {
    p.box('slipper', mat('cloth'), [0.085, 0.028, 0.2], [sx, 0.016, 0.22])
  }

  // Стеновые деревянные рейки вешалки и верхняя полка для головных уборов
  for (let i = -2; i <= 2; i++) {
    p.box('coat-slat', wood, [0.11, 1.32, 0.02], [i * 0.2, 1.14, -0.14])
  }
  p.box('hat-shelf', wood, [1.04, 0.03, 0.24], [0, 1.78, -0.04])
  p.box('hook-rail', metal, [0.96, 0.04, 0.022], [0, 1.56, -0.12])
  for (const hx of [-0.36, -0.12, 0.12, 0.36]) {
    p.box('coat-hook', metal, [0.016, 0.06, 0.045], [hx, 1.55, -0.09])
  }

  // Висящая дорожная куртка, шарф и полевая кепка на полке
  p.box('field-jacket-body', jacket, [0.34, 0.68, 0.11], [-0.24, 1.18, -0.05], [0, 0, -0.03])
  p.box('field-jacket-sleeve-l', jacket, [0.09, 0.54, 0.09], [-0.42, 1.19, -0.04], [0, 0, 0.12])
  p.box('field-jacket-sleeve-r', jacket, [0.09, 0.54, 0.09], [-0.06, 1.19, -0.04], [0, 0, -0.1])
  p.box('scarf', scarf, [0.14, 0.46, 0.06], [0.12, 1.29, -0.06], [0, 0, 0.05])
  p.cylinder('field-cap', dark, 0.11, 0.08, [0.24, 1.84, -0.02])
  p.box('cap-visor', dark, [0.16, 0.012, 0.09], [0.24, 1.81, 0.08], [0.15, 0, 0])

  batchStaticAssembly(p.g)
  return p.g
}

/** Настенное зеркало в раме, полочка с ключами и выключатель света у входной двери. */
export function buildEntryMirrorAndSwitch() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // Зеркало в деревянной раме
  p.box('mirror-backing', wood, [0.5, 0.78, 0.024], [0, 1.38, 0])
  p.box('mirror-glass', mat('glass'), [0.42, 0.7, 0.01], [0, 1.38, 0.015])
  p.box('key-ledge', wood, [0.52, 0.028, 0.11], [0, 0.96, 0.05])
  p.cylinder('key-ring', metal, 0.024, 0.008, [-0.1, 0.98, 0.06])
  p.box('key-tag', mat('orange'), [0.05, 0.01, 0.026], [-0.05, 0.98, 0.06], [0, 0.4, 0])

  // Комнатный клавишный выключатель и распределительная коробка
  p.box('light-switch-plate', enamel, [0.085, 0.085, 0.016], [-0.42, 1.02, 0.008])
  p.box('light-switch-rocker', dark, [0.042, 0.048, 0.014], [-0.42, 1.02, 0.018], [0.18, 0, 0])
  p.cylinder('junction-box', enamel, 0.045, 0.024, [-0.42, 2.45, 0.012], [Math.PI / 2, 0, 0])

  batchStaticAssembly(p.g)
  return p.g
}

/** Этажный электрощиток со счётчиком Квартиры №3 и кнопкой звонка на лестничной площадке. */
export function buildLandingMeterBox() {
  const p = new Parts()
  const dark = mat('dark')

  p.box('meter-cabinet', enamel, [0.42, 0.54, 0.14], [0, 1.48, 0.07])
  p.box('meter-door', metal, [0.38, 0.48, 0.016], [0, 1.48, 0.142])
  p.box('meter-label', label('СЧЁТЧИК · КВАРТИРА 3'), [0.32, 0.062, 0.008], [0, 1.66, 0.152])
  p.box('meter-window', mat('glass'), [0.18, 0.11, 0.012], [0, 1.52, 0.15])
  p.box('meter-dial', dark, [0.16, 0.08, 0.01], [0, 1.52, 0.138])
  p.box('meter-breaker-a', mat('orange'), [0.035, 0.055, 0.02], [-0.06, 1.34, 0.148])
  p.box('meter-breaker-b', dark, [0.035, 0.055, 0.02], [0.02, 1.34, 0.148])
  p.cylinder('conduit-up', metal, 0.016, 1.44, [-0.1, 2.47, 0.03])

  // Кнопка дверного звонка справа от щитка прямо у дверного наличника квартиры
  p.box('bell-housing', dark, [0.06, 0.095, 0.022], [0.34, 1.38, 0.012])
  p.cylinder('bell-button', mat('orange'), 0.016, 0.018, [0.34, 1.38, 0.024], [Math.PI / 2, 0, 0])

  batchStaticAssembly(p.g)
  return p.g
}

/** Кухонный блок квартиры: двухкамерный холодильник, тумба-мойка, фартук, навесной шкафчик и вытяжка. */
export function buildKitchenUnit() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // 1) Двухкамерный бытовой холодильник (северный фланг у стены санузла, локально x = +1.12 при ry = +π/2)
  p.box('fridge-body', enamel, [0.6, 1.58, 0.58], [1.12, 0.8, 0])
  p.box('fridge-lower-door', enamel, [0.58, 0.98, 0.03], [1.12, 0.54, 0.3])
  p.box('fridge-freezer-door', enamel, [0.58, 0.48, 0.03], [1.12, 1.31, 0.3])
  p.box('fridge-gasket', dark, [0.58, 0.018, 0.032], [1.12, 1.05, 0.3])
  p.box('fridge-handle-low', metal, [0.024, 0.26, 0.035], [0.88, 0.84, 0.33])
  p.box('fridge-handle-top', metal, [0.024, 0.18, 0.035], [0.88, 1.24, 0.33])
  p.box('fridge-memo', mat('orange'), [0.11, 0.13, 0.006], [1.16, 1.34, 0.318], [0, 0, -0.08])

  // 2) Кухонная рабочая тумба со столешницей и врезной мойкой (центр x = 0)
  p.box('counter-cabinet', wood, [1.36, 0.82, 0.56], [0, 0.42, -0.01])
  for (const dx of [-0.44, 0, 0.44]) {
    p.box('cabinet-door', wood, [0.41, 0.68, 0.022], [dx, 0.41, 0.28])
    p.box('cabinet-knob', metal, [0.02, 0.09, 0.024], [dx + (dx < 0 ? 0.15 : -0.15), 0.56, 0.3])
  }
  p.box('countertop', linen, [1.4, 0.04, 0.6], [0, 0.85, 0])
  // Врезная мойка и смеситель
  p.box('sink-rim', metal, [0.52, 0.02, 0.42], [-0.34, 0.872, -0.02])
  p.box('sink-basin', dark, [0.44, 0.016, 0.34], [-0.34, 0.878, -0.02])
  p.cylinder('faucet-stem', metal, 0.016, 0.22, [-0.34, 0.98, -0.2])
  p.box('faucet-spout', metal, [0.02, 0.02, 0.16], [-0.34, 1.08, -0.13], [0.15, 0, 0])
  // Разделочная доска и посуда на столешнице
  p.box('cutting-board', wood, [0.32, 0.02, 0.22], [0.28, 0.88, 0.02], [0, 0.08, 0])
  p.cylinder('dish-soap', mat('green'), 0.032, 0.14, [-0.54, 0.94, -0.18])

  // 3) Плиточный фартук и рейлинг
  p.box('kitchen-backsplash', mat('castConcrete'), [2.15, 0.58, 0.018], [-0.38, 1.16, -0.28])
  p.box('utensil-rail', metal, [1.1, 0.014, 0.02], [-0.05, 1.28, -0.25])
  p.box('dish-towel', mat('cloth'), [0.18, 0.28, 0.025], [-0.44, 1.13, -0.24])

  // 4) Навесной посудный шкафчик и полка с банками
  p.box('wall-cupboard', wood, [1.34, 0.62, 0.32], [0, 1.78, -0.13])
  for (const dx of [-0.33, 0.33]) {
    p.box('cupboard-door-frame', wood, [0.63, 0.58, 0.022], [dx, 1.78, 0.04])
    p.box('cupboard-glass', mat('glass'), [0.46, 0.42, 0.01], [dx, 1.78, 0.048])
    p.box('cupboard-handle', metal, [0.018, 0.1, 0.024], [dx + (dx < 0 ? 0.24 : -0.24), 1.62, 0.06])
  }
  p.box('spice-shelf', wood, [0.58, 0.024, 0.18], [0.34, 1.4, -0.2])
  for (const [jx, col] of [
    [0.16, 'orange'],
    [0.32, 'rust'],
    [0.48, 'green'],
  ] as const) {
    p.cylinder('canister', mat(col), 0.045, 0.13, [jx, 1.48, -0.19])
  }

  // 5) Вытяжной зонт над плитой (плита стоит на южном фланге x = -1.18 при ry = +π/2) и воздуховод вплотную в шахту санузла + чайник
  p.box('range-hood', metal, [0.76, 0.14, 0.54], [-1.18, 1.68, -0.02])
  p.box('hood-chimney', metal, [0.24, 0.72, 0.22], [-1.18, 2.1, -0.16])
  p.box('vent-duct', metal, [2.86, 0.18, 0.2], [0.14, 2.52, -0.18])
  p.box('vent-wall-collar', dark, [0.03, 0.24, 0.26], [1.55, 2.52, -0.18])
  p.cylinder('kettle-body', enamel, 0.1, 0.13, [-1.18, 1.0, 0.04])
  p.cylinder('kettle-lid', dark, 0.055, 0.025, [-1.18, 1.075, 0.04])
  p.box('kettle-handle', dark, [0.024, 0.08, 0.12], [-1.18, 1.1, 0.04])

  batchStaticAssembly(p.g)
  return p.g
}

/** Внутреннее оснащение Санузла Квартиры №3: стояк труб с вентилями, унитаз, душ со шторкой, зеркало и полотенцесушитель. */
export function buildBathroomFixtures() {
  const p = new Parts()
  const dark = mat('dark')

  // Общедомовой стояк ХВС/ГВС и канализации от пола до потолка в северо-западном углу (-0.95, -1.12)
  p.cylinder('sewer-riser', dark, 0.055, 3.16, [-0.95, 1.58, -1.12])
  p.cylinder('cold-water-riser', metal, 0.022, 3.16, [-0.78, 1.58, -1.16])
  p.cylinder('hot-water-riser', mat('rust'), 0.022, 3.16, [-0.66, 1.58, -1.16])
  p.cylinder('shutoff-valve-cold', mat('green'), 0.036, 0.02, [-0.78, 1.18, -1.1], [Math.PI / 2, 0, 0])
  p.cylinder('shutoff-valve-hot', mat('orange'), 0.036, 0.02, [-0.66, 1.32, -1.1], [Math.PI / 2, 0, 0])

  // Керамический компакт-унитаз у северной стены (0, -0.98)
  p.cylinder('wc-pedestal', enamel, 0.14, 0.38, [-0.02, 0.19, -0.88])
  p.cylinder('wc-bowl', enamel, 0.2, 0.14, [-0.02, 0.38, -0.82])
  p.box('wc-cistern', enamel, [0.38, 0.36, 0.18], [-0.02, 0.62, -1.08])
  p.box('wc-lid', enamel, [0.36, 0.025, 0.42], [-0.02, 0.46, -0.82])
  p.cylinder('wc-flush-btn', metal, 0.022, 0.02, [-0.02, 0.81, -1.08])
  p.box('paper-holder', metal, [0.12, 0.08, 0.09], [-0.34, 0.64, -0.95])
  p.cylinder('paper-roll', linen, 0.05, 0.1, [-0.34, 0.62, -0.94], [0, 0, Math.PI / 2])

  // Угловой душевой поддон со стойкой, лейкой и собранной шторкой в северо-восточном углу (+0.72, -0.82)
  p.box('shower-tray', enamel, [0.86, 0.1, 0.86], [0.7, 0.05, -0.8])
  p.box('shower-basin', mat('castConcrete'), [0.74, 0.02, 0.74], [0.7, 0.102, -0.8])
  p.cylinder('shower-drain', metal, 0.045, 0.01, [0.7, 0.112, -0.8])
  p.cylinder('shower-riser-bar', metal, 0.012, 1.15, [1.08, 1.48, -0.8])
  p.box('shower-mixer', metal, [0.08, 0.06, 0.18], [1.06, 1.05, -0.8])
  p.box('shower-head-arm', metal, [0.24, 0.02, 0.02], [0.96, 2.02, -0.8])
  p.cylinder('shower-head', metal, 0.065, 0.024, [0.84, 2.0, -0.8])
  // Штанга и отодвинутая к углу душевая шторка
  p.box('curtain-rod-x', metal, [0.88, 0.018, 0.018], [0.7, 2.08, -0.38])
  p.box('curtain-rod-z', metal, [0.018, 0.018, 0.88], [0.27, 2.08, -0.8])
  p.box('shower-curtain', linen, [0.26, 1.88, 0.04], [0.38, 1.1, -0.38])

  // Настенное зеркало с полочкой над умывальником (восточная стена санузла +1.12, z = +0.58)
  p.box('bath-mirror-frame', metal, [0.02, 0.58, 0.46], [1.12, 1.38, 0.58])
  p.box('bath-mirror-glass', mat('glass'), [0.01, 0.52, 0.4], [1.108, 1.38, 0.58])
  p.box('bath-shelf', mat('glass'), [0.12, 0.014, 0.44], [1.06, 1.05, 0.58])
  p.cylinder('tooth-cup', enamel, 0.032, 0.09, [1.06, 1.1, 0.46])

  // Полотенцесушитель с банным полотенцем и вытяжная решётка под потолком
  for (const ry of [1.12, 1.32, 1.52]) {
    p.box('towel-rail', metal, [0.022, 0.022, 0.48], [-1.1, ry, 0.25])
  }
  p.box('bath-towel', mat('orange'), [0.04, 0.46, 0.34], [-1.07, 1.06, 0.25])
  p.box('bath-exhaust-grille', enamel, [0.22, 0.16, 0.02], [-0.55, 2.55, -1.22])

  batchStaticAssembly(p.g)
  return p.g
}

/** Двухместный домашний диван-кушетка и приставной столик с ламповым радиоприёмником в гостиной. */
export function buildLivingSofaAndTable() {
  const p = new Parts()
  const wood = mat('wood')
  const cloth = mat('cloth')
  const dark = mat('dark')

  // Диван-кушетка (ширина 1.66, глубина 0.76, фасад смотрит в +Z локально)
  p.box('sofa-base', wood, [1.62, 0.14, 0.72], [0, 0.2, 0])
  for (const sx of [-0.78, 0.78]) {
    p.box('sofa-armrest', wood, [0.08, 0.56, 0.74], [sx, 0.34, 0])
    for (const sz of [-0.3, 0.3]) p.box('sofa-leg', dark, [0.05, 0.14, 0.05], [sx * 0.94, 0.07, sz])
  }
  p.box('sofa-seat-l', cloth, [0.74, 0.15, 0.64], [-0.38, 0.34, 0.03])
  p.box('sofa-seat-r', cloth, [0.74, 0.15, 0.64], [0.38, 0.34, 0.03])
  p.box('sofa-backrest', cloth, [1.48, 0.44, 0.16], [0, 0.6, -0.26], [-0.08, 0, 0])
  p.box('throw-pillow-a', mat('orange'), [0.3, 0.26, 0.1], [-0.54, 0.54, -0.14], [0.1, 0.22, -0.12])
  p.box('throw-pillow-b', mat('green'), [0.28, 0.24, 0.1], [0.54, 0.53, -0.14], [0.1, -0.2, 0.1])

  // Приставной столик слева от дивана (в мировых — у восточной стены, локально x = -1.16, z = 0.78)
  const tx = -0.82
  const tz = 0.8
  p.box('side-table-top', wood, [0.46, 0.032, 0.46], [tx, 0.54, tz])
  p.box('side-table-shelf', wood, [0.38, 0.022, 0.38], [tx, 0.2, tz])
  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.18, 0.18]) {
      p.box('side-table-leg', wood, [0.034, 0.52, 0.034], [tx + lx, 0.26, tz + lz])
    }
  }
  // Ламповый радиоприёмник и книги на столике
  p.box('radio-case', wood, [0.26, 0.15, 0.13], [tx, 0.63, tz - 0.04], [0, 0.22, 0])
  p.box('radio-grille', cloth, [0.14, 0.09, 0.012], [tx - 0.04, 0.63, tz + 0.025], [0, 0.22, 0])
  p.box('radio-dial', screenMat, [0.075, 0.032, 0.012], [tx + 0.06, 0.65, tz + 0.005], [0, 0.22, 0])
  p.cylinder('radio-antenna', metal, 0.004, 0.34, [tx - 0.09, 0.86, tz - 0.08], [0, 0, -0.18])
  p.box('book-stack-a', mat('rust'), [0.18, 0.032, 0.13], [tx + 0.04, 0.23, tz], [0, -0.12, 0])
  p.box('book-stack-b', dark, [0.16, 0.028, 0.12], [tx + 0.04, 0.26, tz], [0, 0.08, 0])

  batchStaticAssembly(p.g)
  return p.g
}

/** Домашние карниз и собранные по бокам тканевые портьеры для окна квартиры. */
export function buildWindowCurtains(winWidth = 1.5) {
  const p = new Parts()
  const cloth = mat('cloth')
  const tie = mat('rust')

  const rodW = winWidth + 0.38
  p.box('curtain-rod', metal, [rodW, 0.022, 0.022], [0, 2.44, 0.07])
  for (const sx of [-rodW / 2, rodW / 2]) {
    p.cylinder('rod-finial', metal, 0.024, 0.032, [sx, 2.44, 0.07], [0, 0, Math.PI / 2])
    p.box('rod-bracket', metal, [0.02, 0.03, 0.07], [sx * 0.86, 2.44, 0.035])
  }
  for (const side of [-1, 1]) {
    const cx = side * (winWidth / 2 + 0.04)
    p.box('drape-upper', cloth, [0.28, 0.82, 0.045], [cx, 2.01, 0.065], [0, 0, side * 0.04])
    p.box('drape-lower', cloth, [0.24, 0.68, 0.045], [cx + side * 0.02, 1.28, 0.065], [0, 0, -side * 0.03])
    p.box('drape-tieback', tie, [0.26, 0.035, 0.055], [cx + side * 0.01, 1.62, 0.068])
  }

  batchStaticAssembly(p.g)
  return p.g
}

/** Документы на обеденно-рабочем столе: Ордер постоя №3-В, заметки И. Томина, карандаш и миска. */
export function buildTableOrderProps() {
  const p = new Parts()
  const dark = mat('dark')

  // Локальная столешница table имеет высоту 0.78 м; штатная лампа стоит в (-0.5, -0.24), кружка в (0.4, 0.2)
  p.box('order-folder', mat('orange'), [0.32, 0.016, 0.23], [0.22, 0.79, 0.14], [0, 0.16, 0])
  p.box('order-sheet', linen, [0.27, 0.012, 0.19], [0.23, 0.802, 0.15], [0, 0.22, 0])
  p.box('pencil', dark, [0.15, 0.008, 0.008], [0.04, 0.786, 0.18], [0, -0.35, 0])
  p.cylinder('tin-bowl', metal, 0.085, 0.048, [0.12, 0.804, -0.18])

  batchStaticAssembly(p.g)
  return p.g
}
