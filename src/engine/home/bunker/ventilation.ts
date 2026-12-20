import * as THREE from 'three'
import { bunkerMaterial } from './palette'
import { addBunkerLamp } from './lighting'
import { BUNKER_FLOOR } from './geometry'
import type { BunkerGeometry } from './geometry'

export function buildBunkerVentilation(g: BunkerGeometry): THREE.Group {
  const { shell } = g
  // Supply trunks run above the spine; repeatable branches serve common spaces and all private cabins.
  g.box('bunker:vent-main-duct', 'metal', [20.8, 0.42, 0.42], [15.4, BUNKER_FLOOR + 2.72, 8.55])
  for (const [id, x] of [['kitchen', 6.2], ['showers', 13.8], ['plant', 21.5]] as const)
    g.box(`bunker:vent-branch-${id}`, 'metal', [0.38, 0.34, 7.0], [x, BUNKER_FLOOR + 2.72, 4.95])
  g.box('bunker:vent-branch-cabins', 'metal', [0.38, 0.34, 10.8], [14.0, BUNKER_FLOOR + 2.72, 14.0])
  for (const x of [5, 11, 17, 23])
    g.box('bunker:vent-cabin-feed', 'metal', [Math.abs(x - 14) + 0.5, 0.3, 0.3], [(x + 14) / 2, BUNKER_FLOOR + 2.72, 11.0])
  g.box('bunker:vent-fan-casing', 'dark', [1.3, 0.92, 0.48], [24.2, BUNKER_FLOOR + 2.02, 1.25])
  g.cylinder('bunker:vent-fan-ring', 0.4, 0.1, [24.2, BUNKER_FLOOR + 2.02, 0.98], 'metal', [Math.PI / 2, 0, 0])
  g.cylinder('bunker:vent-fan-hub', 0.12, 0.14, [24.2, BUNKER_FLOOR + 2.02, 0.9], 'orange', [Math.PI / 2, 0, 0])
  const fanRotor = new THREE.Group()
  fanRotor.name = 'bunker:vent-fan-rotor'
  fanRotor.position.set(24.2, BUNKER_FLOOR + 2.02, 0.88)
  shell.add(fanRotor)
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.035), bunkerMaterial('metal'))
    blade.name = 'bunker:vent-fan-blade'
    blade.geometry.userData.ownedAssemblyGeometry = true
    blade.position.set(Math.cos(angle) * 0.16, Math.sin(angle) * 0.16, 0)
    blade.rotation.z = angle + Math.PI / 4
    fanRotor.add(blade)
  }
  g.box('bunker:vent-intake-stack', 'metal', [0.38, 0.78, 0.38], [24.2, BUNKER_FLOOR + 2.88, 1.0])
  g.box('bunker:vent-intake-cap', 'orange', [0.62, 0.08, 0.62], [24.2, BUNKER_FLOOR + 3.23, 1.0])
  for (const [id, x, z] of [
    ['mess', 6.2, 4.0], ['showers', 13.8, 4.2], ['plant', 21.5, 3.6], ['cabin-01', 5, 15], ['cabin-02', 11, 15], ['cabin-03', 17, 15], ['cabin-04', 23, 15], ['hall', 15, 9.0],
  ] as const) g.grille(id, x, z, id === 'hall' ? 1.2 : 0.9)
  g.box('bunker:pipe-water-cold', 'green', [0.07, 0.07, 5.6], [18.1, BUNKER_FLOOR + 1.65, 4.7])
  g.box('bunker:pipe-water-hot', 'orange', [0.07, 0.07, 4.2], [18.5, BUNKER_FLOOR + 1.5, 4.0])
  for (const z of [3.6, 4.7, 5.8]) g.cylinder('bunker:pipe-valve', 0.13, 0.07, [18.1, BUNKER_FLOOR + 1.65, z], 'metal', [0, 0, Math.PI / 2])
  addBunkerLamp(g, 'plant', 21.2, 5.0, 2.6, 6.0, 0xffc980)

  return fanRotor
}
