import { label } from '../../../assemblies/label'
import { BUNKER_FLOOR } from '../geometry'
import type { BunkerGeometry } from '../geometry'

/** Emergency fire equipment is kept together on the main spine, between cabin entrances. */
export function buildBunkerSafetyEquipment(g: BunkerGeometry) {
  const wallZ = 9.98
  const panelX = 8.05

  // Wall-mounted alarm call point with a guarded pull handle and a clear, high-contrast legend.
  g.box('bunker:fire-alarm:backplate', 'dark', [0.42, 0.52, 0.12], [panelX, BUNKER_FLOOR + 1.48, wallZ])
  g.box('bunker:fire-alarm:face', 'orange', [0.34, 0.38, 0.025], [panelX, BUNKER_FLOOR + 1.48, wallZ - 0.073])
  g.box('bunker:fire-alarm:legend', label('ПОЖАР'), [0.30, 0.13, 0.018], [panelX, BUNKER_FLOOR + 1.61, wallZ - 0.094])
  g.box('bunker:fire-alarm:guard', 'metal', [0.20, 0.045, 0.035], [panelX, BUNKER_FLOOR + 1.36, wallZ - 0.105])
  g.cylinder('bunker:fire-alarm:button', 0.045, 0.035, [panelX, BUNKER_FLOOR + 1.36, wallZ - 0.12], 'hazard', [Math.PI / 2, 0, 0])

  // A strapped portable extinguisher hangs beside the call point, clear of the walking line.
  const x = 8.88
  const z = 9.90
  g.cylinder('bunker:extinguisher:body', 0.105, 0.68, [x, BUNKER_FLOOR + 0.82, z], 'orange')
  g.cylinder('bunker:extinguisher:base', 0.11, 0.045, [x, BUNKER_FLOOR + 0.48, z], 'dark')
  g.cylinder('bunker:extinguisher:neck', 0.052, 0.10, [x, BUNKER_FLOOR + 1.21, z], 'metal')
  g.box('bunker:extinguisher:handle', 'dark', [0.19, 0.035, 0.055], [x + 0.02, BUNKER_FLOOR + 1.28, z])
  g.cylinder('bunker:extinguisher:pin', 0.018, 0.15, [x - 0.07, BUNKER_FLOOR + 1.31, z], 'metal', [0, 0, Math.PI / 2])
  for (const y of [0.65, 1.0])
    g.cylinder(`bunker:extinguisher:retaining-band:${y}`, 0.12, 0.045, [x, BUNKER_FLOOR + y, z], 'dark')
  g.box('bunker:extinguisher:tag', label('ОГНЕТУШИТЕЛЬ'), [0.64, 0.20, 0.02], [x, BUNKER_FLOOR + 1.67, z - 0.04])

  // Raised direction chevrons point down to the equipment; they are visual-only wall markings.
  for (let i = 0; i < 3; i++)
    g.box(`bunker:fire-marker:chevron:${i + 1}`, i === 1 ? 'orange' : 'metal', [0.045, 0.12, 0.035], [7.55 + i * 0.22, BUNKER_FLOOR + 2.22, 9.88], [0, 0, Math.PI / 4])
}
