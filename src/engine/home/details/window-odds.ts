import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel } from '../../assemblies/resources'
import { mat } from '../../materials'

/** Small domestic traces at the north window: a watering can and an outdoor spirit thermometer. */
export function buildApartmentWindowOdds() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.round('watering-can-body', enamel, [0.22, 0.2, 0.34], [-20.42, 6.53, 21.93], 0.025)
  p.cylinder('watering-can-neck', steel, 0.055, 0.11, [-20.42, 6.67, 21.78], [Math.PI / 2, 0, 0])
  p.beam('watering-can-spout', steel, [-20.42, 6.66, 21.78], [-20.55, 6.73, 21.62], 0.022)
  p.ring('watering-can-handle', steel, 0.085, [-20.42, 6.69, 22.08], [Math.PI / 2, 0, 0])
  // Mounted on the inside of the north window jamb; the red alcohol column remains visible in silhouette.
  p.box('spirit-thermometer-back', mat('wood'), [0.07, 0.46, 0.026], [-20.84, 7.56, 21.31])
  p.box('spirit-thermometer-glass', mat('glass'), [0.034, 0.38, 0.018], [-20.84, 7.56, 21.33])
  p.box('spirit-thermometer-fluid', mat('orange'), [0.008, 0.17, 0.01], [-20.84, 7.46, 21.343])
  for (let i = 0; i < 5; i++) p.box('thermometer-tick', dark, [0.018, 0.006, 0.006], [-20.84, 7.42 + i * 0.07, 21.347])
  batchStaticAssembly(p.g)
  return p.g
}
