import { label } from '../../assemblies/label'
import { BUNKER_FLOOR } from './geometry'
import type { BunkerGeometry } from './geometry'

export function buildBunkerPlant(g: BunkerGeometry) {
  // Utility plant: one dedicated room for water storage, filtration, backup power and air handling.
  g.cylinder('bunker:water-tank:main', 0.7, 1.85, [19.0, BUNKER_FLOOR + 0.94, 2.35], 'metal')
  g.cylinder('bunker:water-tank:cap', 0.73, 0.11, [19.0, BUNKER_FLOOR + 1.9, 2.35], 'orange')
  g.box('bunker:water-tank-label', label('ЗАПАС ВОДЫ'), [0.86, 0.16, 0.025], [19.0, BUNKER_FLOOR + 0.95, 3.04])
  for (const y of [0.35, 0.75, 1.15, 1.55]) g.box('bunker:water-tank-rib', 'dark', [1.34, 0.055, 1.34], [19.0, BUNKER_FLOOR + y, 2.35])
  g.box('bunker:filter-skid', 'dark', [1.15, 0.25, 0.8], [21.2, BUNKER_FLOOR + 0.14, 2.25])
  for (let i = 0; i < 3; i++) {
    g.cylinder('bunker:filter-canister', 0.2, 1.05, [20.85 + i * 0.34, BUNKER_FLOOR + 0.72, 2.25], i === 1 ? 'green' : 'metal')
    g.cylinder('bunker:filter-cap', 0.22, 0.08, [20.85 + i * 0.34, BUNKER_FLOOR + 1.28, 2.25], 'orange')
  }
  g.box('bunker:filter-label', label('УГОЛЬНЫЙ ФИЛЬТР'), [1.08, 0.15, 0.025], [21.2, BUNKER_FLOOR + 1.48, 2.7])
  g.box('bunker:generator', 'dark', [1.65, 1.25, 1.1], [23.8, BUNKER_FLOOR + 0.63, 2.4])
  g.box('bunker:generator-panel', 'indicator', [0.62, 0.32, 0.04], [23.8, BUNKER_FLOOR + 0.85, 1.82])
  g.box('bunker:generator-label', label('ДИЗЕЛЬ · РЕЗЕРВ'), [1.18, 0.15, 0.025], [23.8, BUNKER_FLOOR + 1.14, 3.0])
  for (const x of [23.25, 24.35]) g.cylinder('bunker:generator-exhaust', 0.08, 0.24, [x, BUNKER_FLOOR + 1.34, 2.4], 'metal')
  g.box('bunker:service-cabinet', 'metal', [1.1, 1.75, 0.65], [25.0, BUNKER_FLOOR + 0.88, 5.5])
  g.box('bunker:service-cabinet-display', 'indicator', [0.42, 0.24, 0.035], [25.0, BUNKER_FLOOR + 1.28, 5.14])
  g.box('bunker:service-cabinet-label', label('ВОЗДУХ · ДАВЛЕНИЕ'), [0.96, 0.13, 0.025], [25.0, BUNKER_FLOOR + 1.57, 5.12])
  for (const z of [5.0, 5.4, 5.8]) g.cylinder('bunker:service-control', 0.06, 0.06, [25.0, BUNKER_FLOOR + 0.84, z], 'orange', [Math.PI / 2, 0, 0])

}
