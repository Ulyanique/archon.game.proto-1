import { BUNKER_FLOOR } from '../geometry'
import type { BunkerGeometry } from '../geometry'

/** Interior base rails and expansion ribs break the large cast-concrete shell into serviceable panels. */
export function buildBunkerShellLining(g: BunkerGeometry) {
  // Low protective rails are set just proud of each inner face, without reducing the clear floor width.
  g.box('bunker:base-rail:west', 'dark', [0.06, 0.16, 19.55], [2.17, BUNKER_FLOOR + 0.09, 10])
  g.box('bunker:base-rail:east', 'dark', [0.06, 0.16, 19.55], [25.83, BUNKER_FLOOR + 0.09, 10])
  g.box('bunker:base-rail:north', 'dark', [23.55, 0.16, 0.06], [14, BUNKER_FLOOR + 0.09, 0.17])
  g.box('bunker:base-rail:south', 'dark', [23.55, 0.16, 0.06], [14, BUNKER_FLOOR + 0.09, 19.83])

  const seam = (id: string, x: number, z: number, vertical: boolean, normal: 'x' | 'z', direction: -1 | 1) => {
    const size: [number, number, number] = vertical ? [0.035, 3.0, 0.045] : [0.045, 3.0, 0.035]
    g.box(`bunker:wall-rib:${id}`, 'metal', size, [x, BUNKER_FLOOR + 1.55, z])
    for (const y of [0.28, 2.82]) {
      const boltSize: [number, number, number] = vertical ? [0.055, 0.055, 0.018] : [0.018, 0.055, 0.055]
      const boltX = x + (normal === 'x' ? direction * 0.025 : 0)
      const boltZ = z + (normal === 'z' ? direction * 0.025 : 0)
      g.box(`bunker:wall-rib-bolt:${id}:${y}`, 'dark', boltSize, [boltX, BUNKER_FLOOR + y, boltZ])
    }
  }

  let index = 0
  for (const z of [3.5, 7.0, 10.5, 14.0, 17.5]) {
    seam(`west-${index}`, 2.17, z, true, 'x', 1)
    seam(`east-${index}`, 25.83, z, true, 'x', -1)
    index++
  }
  index = 0
  for (const x of [3.5, 7.0, 10.5, 14.0, 17.5, 21.0, 24.5]) {
    seam(`north-${index}`, x, 0.17, false, 'z', 1)
    seam(`south-${index}`, x, 19.83, false, 'z', -1)
    index++
  }
}
