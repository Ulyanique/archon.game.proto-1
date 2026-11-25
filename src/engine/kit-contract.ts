// Метры, Y вверх, фасад +Z. Коллизия только у крупных частей, не у листьев/проводов.
export type KitKind = 'marketStall' | 'streetLamp' | 'downpipe' | 'tree' | 'poplar' | 'bench' | 'planter' | 'sink' | 'radiator' | 'medicalBed' | 'bin' | 'litter' | 'bulkhead' | 'window' | 'sign-clinic' | 'sign-admin' | 'sign-market' | 'sign-bar' | 'sign-gate'
export interface KitCollider { x: number; y: number; z: number; sx: number; sy: number; sz: number; material: string }
export const kitColliders = (kind: KitKind): KitCollider[] => {
  const box = (sx: number, sy: number, sz: number, y: number, material = 'metal'): KitCollider[] => [{ x: 0, y, z: 0, sx, sy, sz, material }]
  switch (kind) {
    case 'marketStall': return [{ x: 0, y: .55, z: 1.25, sx: 5.8, sy: 1.1, sz: 1, material: 'wood' }, ...[-3, 3].flatMap((x) => [-1.4, 1.4].map((z) => ({ x, y: 1.6, z, sx: .14, sy: 3.2, sz: .14, material: 'wood' })))]
    case 'window': return box(1.34, 1.13, .025, 0, 'glass')
    case 'tree': case 'poplar': return box(.46, 3.6, .46, 1.8, 'wood')
    case 'bench': return box(1.8, .8, .6, .4, 'wood')
    case 'planter': return box(1.5, .42, 1.5, .21, 'concrete')
    case 'sink': return box(.7, 1, .5, .5)
    case 'radiator': return box(1.2, .65, .18, .4)
    case 'medicalBed': return box(.95, .7, 2.1, .35)
    case 'bin': return box(.62, .9, .62, .45)
    default: return []
  }
}
