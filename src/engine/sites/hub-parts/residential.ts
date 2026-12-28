import { HOME_FLOOR_Y } from '../../../game/home'
import { FLOOR_H } from '../../hub-layout'
import type { B } from '../builder'

// Жилблок: три этажа на монолитном каркасе.
// Западная часть (x < -24.75) — светлая лестничная клетка и площадки подъезда;
// восточная часть (x > -24.75) — изолированные стеной и входными дверями квартиры.
export function buildHubResidential(b: B) {
  b.building(-24, 26, 12, 10, FLOOR_H * 3, 's', 'concrete2', { doorW: 2.6, doorH: 2.72 })

  // 1-й этаж: общий входной вестибюль, вахта коменданта и печь обогрева
  b.furn('barrelfire', -22.0, 22.4, 0, 0)
  b.furn('table', -20.6, 24.0, 0, 0)
  b.furn('chair', -20.6, 25.2, 0, Math.PI)
  b.furn('bench', -19.2, 27.6, 0, Math.PI / 2)
  b.furn('cratebox', -26.0, 22.8, 0, 0.2)
  b.ceilLamp(-24, 26, FLOOR_H - 0.54, 'white', undefined, true)

  // 2-й этаж: жилая секция соседей (Марты Клин и Яна Вебера) + свет лестничной площадки
  const y2 = FLOOR_H
  b.furn('bed', -19.25, 25.45, y2, -Math.PI / 2)
  b.furn('table', -22.05, 27.4, y2, Math.PI / 2)
  b.furn('chair', -22.05, 28.4, y2, Math.PI)
  b.furn('shelf', -19.08, 21.48, y2, 0)
  b.ceilLamp(-21.2, 26.0, y2 + FLOOR_H - 0.54, 'white', undefined, true)
  b.ceilLamp(-25.6, 23.8, y2 + FLOOR_H - 0.54, 'white', undefined, true)

  // 3-й этаж: Квартира №3 игрока. Детализированная кровать добавляется отдельной сборкой
  // в furnishing.ts; не создаём здесь второй базовый bed-меш поверх неё.
  const y3 = HOME_FLOOR_Y
  b.furn('shelf', -19.08, 21.48, y3, 0)
  b.furn('stove', -23.76, 26.86, y3, Math.PI / 2)
  b.furn('table', -22.05, 26.55, y3, Math.PI / 2)
  b.furn('chair', -22.05, 25.56, y3, 0)
  b.furn('chair', -22.05, 27.54, y3, Math.PI)
  b.ceilLamp(-20.2, 25.6, y3 + FLOOR_H - 0.28, 'white', 'home:lights')
  b.ceilLamp(-22.9, 28.2, y3 + FLOOR_H - 0.28, 'white', 'home:lights')
  b.ceilLamp(-25.5, 29.6, y3 + FLOOR_H - 0.28, 'white', undefined, true)
}
