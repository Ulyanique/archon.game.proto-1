/** Ландшафты открытой пустыни. Порядок — номер в весах, менять его нельзя: по нему строятся места в мире. */
export const LANDS = ['steppe', 'mesa', 'dunes', 'craters', 'salt', 'deadwood'] as const
export type Land = (typeof LANDS)[number]

export const LAND_NAMES: Record<Land, string> = {
  steppe: 'Серая степь',
  mesa: 'Медные столы',
  dunes: 'Поющие пески',
  craters: 'Выжженное поле',
  salt: 'Белое дно',
  deadwood: 'Мёртвый бор',
}
/** Доля каждого ландшафта в точке; сумма равна единице. */
export type LandWeights = Record<Land, number>
