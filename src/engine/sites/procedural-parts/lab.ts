import type { GenerationContext } from './context'
export function buildLab(ctx: GenerationContext) {
  const { b, r, furn, termId, danger } = ctx

  b.building(0, 0, 14, 10, 3.8, 'e', 'concrete', { doorW: 2.4, roof: true })
  for (let i = -2; i <= 2; i++) b.box(i * 2.4, 1.5, -3, 1.2, 2.8, 1.2, 'bio')
  b.container(
    5,
    3,
    0,
    0,
    'Лабораторный шкаф',
    [
      ['c_chem', 4],
      ['m_antibio', 1],
      ['m_radaway', 1],
      ['m_stim', 1],
    ],
    { id: b.id('c') },
  )
  b.terminal(-5.4, 2, 1.57, termId(), 0)
  b.ceilLamp(0, 0, 3.3, 'white')
  b.lamp(10, 8, 'green', 3.4)
  // лаборатория: рабочие столы, стеллажи с образцами, койка для осмотра
  furn('desk', 3.2, 2.6, 0)
  furn('desk', 3.2, 0.2, 0)
  furn('shelf', -5.6, -2.4, Math.PI / 2)
  furn('bed', 5.4, -3.0, 0)
  furn('chair', 1.6, 2.6, Math.PI / 2)
  b.enemy('hound', 4, 8, {})
  b.enemy('hound', -5, 8, {})
  if (danger > 0.3) b.enemy('hound', 0, 12, {})
  // «Эхо» — мутант-стрелок с залпом; на дальних лабораториях становится хозяином площадки
  if (danger > 0.35 || r() < 0.3) b.enemy('echo', -8, -8, {})
}
