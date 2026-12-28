/** Строка HUD вертолёта. Чистая функция: единицы и округление без сцены. */
export interface HelicopterHudState {
  /** Высота центра корпуса над землёй, м. */
  altitude: number
  /** Скорость, м/с. */
  speed: number
  /** Коллектив 0..1. */
  collective: number
  /** Вертикальная скорость, м/с (+ вверх). */
  vertical: number
}

export function formatHelicopterHud(s: HelicopterHudState): string {
  const state = s.altitude < 0.3 ? 'НА ЗЕМЛЕ' : 'В ВОЗДУХЕ'
  const climb = s.altitude < 0.3 ? 'на стоянке' : Math.abs(s.vertical) < 0.2 ? 'зависание' : s.vertical > 0 ? `подъём ${s.vertical.toFixed(1)} м/с` : `снижение ${(-s.vertical).toFixed(1)} м/с`
  return `ВЕРТОЛЁТ · ${state} · высота ${Math.max(0, s.altitude).toFixed(1)} м · скорость ${(s.speed * 3.6).toFixed(0)} км/ч · шаг ${Math.round(s.collective * 100)}% · ${climb} · W/S тангаж · A/D крен · Q/F педали · Space шаг вверх · Ctrl шаг вниз · E выход`
}
