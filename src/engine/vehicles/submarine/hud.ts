/** Строка HUD подлодки. Чистая функция: единицы и округление без сцены. */
export interface SubmarineHudState {
  /** Глубина центра корпуса под уровнем воды, м (отрицательно — над водой). */
  depth: number
  /** Балласт 0..1. */
  ballast: number
  /** Скорость, м/с. */
  speed: number
  /** Угол рулей глубины −1..1. */
  planes: number
}

export function formatSubmarineHud(s: SubmarineHudState): string {
  const depth = Math.max(0, s.depth)
  const state = s.depth < -0.5 ? 'НАД ВОДОЙ' : 'ПОД ВОДОЙ'
  const planes = s.planes > 0.05 ? 'нос вниз' : s.planes < -0.05 ? 'нос вверх' : 'рули ровно'
  return `ПОДЛОДКА · ${state} · глубина ${depth.toFixed(1)} м · скорость ${(s.speed * 3.6).toFixed(0)} км/ч · балласт ${Math.round(s.ballast * 100)}% · ${planes} · W/S ход · A/D руль · Q/F рули · Space погружение · Ctrl продувка · E выход`
}
