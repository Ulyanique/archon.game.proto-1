import type { B } from '../builder'

export function buildHubEntrance(b: B) {
  // плац и памятник
  b.box(0, 0.04, 0, 56, 0.08, 56, 'plaza', { solid: false })
  b.box(0, 0.5, 0, 3.4, 1.0, 3.4, 'concrete')
  b.box(0, 3, 0, 1.1, 4, 1.1, 'concrete')
  b.box(0, 5.2, 0, 2.2, 0.15, 1.5, 'orange', { ry: 0.4 })
  b.box(0, 1.1, 1.75, 2.6, 0.5, 0.1, 'dark', { solid: false })
  // периметр: 28 секций, ворота (i=7) и «технологический проём» (i=16)
  const N = 28
  for (let i = 0; i < N; i++) {
    if (i === 7 || i === 16) continue
    const th = (i / N) * Math.PI * 2
    const len = ((2 * Math.PI * 50) / N) * 1.03
    b.box(50 * Math.cos(th), 1.4, 50 * Math.sin(th), len, 2.8, 0.7, i % 3 === 0 ? 'rust' : 'concrete2', {
      ry: Math.atan2(-Math.cos(th), -Math.sin(th)),
    })
  }
  b.box(-45.5, 0.4, -18.5, 4.2, 0.6, 0.6, 'concrete2', { ry: 0.5, tilt: undefined })
  // сухие кусты/трава по краям плаца: разрывают монотонную плоскость у стен
  {
    const r = b.r
    // Куртины сухой травы: несколько «пятен» по краям плаца, в каждом 3–7 кустов.
    for (let p = 0; p < 22; p++) {
      const th = 0.15 + r() * Math.PI * 1.7,
        rr = 20 + r() * 24
      const cx = Math.cos(th) * rr,
        cz = Math.sin(th) * rr
      if (Math.abs(cx) < 14 && cz > 26) continue
      const n = 3 + Math.floor(r() * 5)
      for (let i = 0; i < n; i++) {
        const x = cx + (r() - 0.5) * 5,
          z = cz + (r() - 0.5) * 5
        if (Math.abs(x) < 12 && Math.abs(z) < 12) continue
        b.add({ k: 'bush', x: b.s.x + x, y: b.s.y0, z: b.s.z + z, r: 0.16 + r() * 0.24, seed: r() })
      }
    }
  }
  b.box(0, 3.6, 50, 11.4, 0.5, 0.9, 'hazard', { solid: false })
  // рама ворот: без стоек и перекладины при поднятом полотне ворота висят в воздухе
  for (const sx of [-5.9, 5.9]) {
    b.box(sx, 2.1, 50, 0.55, 4.2, 1.1, 'metal')
    b.box(sx, 4.35, 50, 0.9, 0.25, 1.3, 'dark', { solid: false })
  }
  b.box(0, 4.5, 50, 12.6, 0.6, 1.0, 'metal', { solid: false })
  b.box(0, 4.15, 50, 11.2, 0.12, 0.7, 'dark', { solid: false })
  b.door(0, 50, 11, 3.2, 0, { mode: 'up', name: 'Ворота «Приёмной-9»', lockFlag: 'gate_open', gate: true, openFlag: 'gate_open' })
}
