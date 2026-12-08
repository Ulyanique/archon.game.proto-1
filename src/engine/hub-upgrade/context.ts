// Авторская логика участка использует те же сборки, что могут использовать proc-сайты.
// Новые ID имеют свой namespace; старые динамические объекты не перенумеровываются.
import { rotateXZ } from '../hub-layout'
import type { KitKind } from '../kit-contract'
import { kitColliders } from '../kit-contract'
import { mulberry } from '../noise'
import type { Spec } from '../sites'

export interface HubShell {
  x: number
  z: number
  w: number
  d: number
  h: number
  door: string | null
  material: string
  options: any
  specs: Spec[]
}

export function createHubContext(source: Spec[], sourceShells: HubShell[]) {
  // Позиции меняются только в своей копии: повторный проход не накапливает повороты.
  const copies = new Map(source.map((s) => [s, { ...s }]))
  const original = source.map((s) => copies.get(s)!)
  const shells = sourceShells.map((s) => ({ ...s, specs: s.specs.map((p) => copies.get(p)!) }))
  const out = [...original],
    r = mulberry(90017)
  let serial = 0
  const add = (s: Omit<Spec, 'id'> & { id?: string }) => {
    const sp = { id: s.id ?? `hub:detail:${serial++}`, ...s } as Spec
    out.push(sp)
    return sp
  }
  const box = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    material: string,
    extra: Record<string, unknown> = {},
  ) => add({ k: 'box', x, y, z, sx, sy, sz, mat: material, solid: true, ...extra })
  const kit = (kind: KitKind, x: number, y: number, z: number, ry = 0, variant = 0) => {
    const root = add({ k: 'kit', kind, x, y, z, ry, variant })
    for (const [i, c] of kitColliders(kind).entries()) {
      const [cx, cz] = rotateXZ(x + c.x, z + c.z, x, z, ry)
      box(cx, y + c.y, cz, c.sx, c.sy, c.sz, c.material, { hidden: true, ry, id: `${root.id}:collision:${i}` })
    }
    return root
  }

  return {
    out,
    original,
    shells,
    r,
    add,
    box,
    kit,
    get serial() {
      return serial
    },
  }
}
export type HubContext = ReturnType<typeof createHubContext>
