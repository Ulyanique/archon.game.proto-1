import type { BuildingContext } from './context'
export function buildWalls(ctx: BuildingContext) {
  const { shell, b, clinic, wallMat, kit, box } = ctx
  for (const s of shell.specs)
    if (clinic && s.k === 'box' && s.sy === 0.1) {
      s.mat = 'castConcrete'
      s.tile = 1.5
    }
  for (const side of ['n', 's', 'e', 'w']) {
    const alongX = side === 'n' || side === 's',
      length = alongX ? b.w : b.d
    const center = alongX ? b.x : b.z,
      fixed = alongX ? b.z + ((side === 's' ? 1 : -1) * b.d) / 2 : b.x + ((side === 'e' ? 1 : -1) * b.w) / 2
    const gaps: { c: number; w: number; bottom: number; top: number }[] = []
    if (shell.door === side) gaps.push({ c: center, w: shell.options.doorW ?? 2.6, bottom: 0, top: 2.8 })
    for (const g of shell.options.gaps?.[side] ?? []) gaps.push({ bottom: 0, ...g })
    if (shell.door !== side && !gaps.length) {
      for (const offset of length >= 9 ? [-length * 0.26, length * 0.26] : [0]) {
        gaps.push({ c: center + offset, w: 1.5, bottom: 1.05, top: 2.35 })
        kit(
          'window',
          alongX ? center + offset : fixed,
          1.7,
          alongX ? fixed : center + offset,
          alongX ? (side === 's' ? 0 : Math.PI) : side === 'e' ? Math.PI / 2 : -Math.PI / 2,
        )
        // Подоконный радиатор — не загораживает проход в центре комнаты.
        if (b.name === 'clinic' || b.name === 'admin')
          kit(
            'radiator',
            alongX ? center + offset : fixed + (side === 'e' ? -0.4 : 0.4),
            0,
            alongX ? fixed + (side === 's' ? -0.4 : 0.4) : center + offset,
            alongX ? 0 : Math.PI / 2,
          )
      }
    }
    const seg = (a: number, c: number, low: number, high: number) => {
      if (c - a < 0.01 || high <= low) return
      box(
        alongX ? (a + c) / 2 : fixed,
        (low + high) / 2,
        alongX ? fixed : (a + c) / 2,
        alongX ? c - a : 0.42,
        high - low,
        alongX ? 0.42 : c - a,
        wallMat,
        clinic ? { tile: 1 } : {},
      )
    }
    let cursor = center - length / 2
    for (const gap of gaps.sort((a, b) => a.c - b.c)) {
      seg(cursor, gap.c - gap.w / 2, 0, b.h)
      seg(gap.c - gap.w / 2, gap.c + gap.w / 2, 0, gap.bottom)
      seg(gap.c - gap.w / 2, gap.c + gap.w / 2, gap.top, b.h)
      cursor = gap.c + gap.w / 2
    }
    seg(cursor, center + length / 2, 0, b.h)
    // Цоколь/пояс над окнами связывают стену, но не перекрывают дверь.
    if (shell.door !== side && !shell.options.gaps?.[side])
      box(
        alongX ? b.x : fixed,
        0.22,
        alongX ? fixed : b.z,
        alongX ? length : 0.49,
        0.42,
        alongX ? 0.49 : length,
        clinic ? 'castConcrete' : 'concrete2',
        clinic ? { tile: 1 } : {},
      )
    box(
      alongX ? b.x : fixed,
      b.h - 0.22,
      alongX ? fixed : b.z,
      alongX ? length + 0.2 : 0.53,
      0.18,
      alongX ? 0.53 : length + 0.2,
      clinic ? 'clinicTrim' : 'plasterB',
      { solid: false },
    )
  }
}
