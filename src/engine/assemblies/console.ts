import { mat } from '../materials'
import { Parts } from './parts'
import { enamel, light, metal, screenMat } from './resources'

/** Полноразмерная консоль: эргономика стоящего оператора, фасад +Z. */
export function consoleAssembly() {
  const p = new Parts()
  p.round('plinth', metal, [0.78, 0.09, 0.62], [0, 0.055, 0])
  p.round('pedestal', metal, [0.57, 0.87, 0.44], [0, 0.5, -0.05])
  p.round('CRT-shell', enamel, [0.79, 0.6, 0.58], [0, 1.18, -0.04], 0.055)
  p.round('bezel', mat('dark'), [0.68, 0.46, 0.045], [0, 1.2, 0.272])
  const screen = p.round('CRT-glass', screenMat, [0.58, 0.355, 0.035], [0, 1.22, 0.302], 0.025)
  for (let i = 0; i < 7; i++)
    p.box('phosphor-line', light, [0.18 + (i % 3) * 0.12, 0.004, 0.002], [-0.12 + (i % 3) * 0.06, 1.34 - i * 0.034, 0.321])
  p.box('keyboard-tray', metal, [0.78, 0.055, 0.38], [0, 0.91, 0.29], [0.12, 0, 0])
  for (let row = 0; row < 4; row++)
    for (let k = 0; k < 10; k++) p.box('keycap', enamel, [0.047, 0.014, 0.038], [-0.28 + k * 0.06, 0.954 - row * 0.006, 0.18 + row * 0.055])
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++) p.box('vent-slot', mat('dark'), [0.002, 0.015, 0.22], [side * 0.397, 1.04 + i * 0.033, -0.08])
  p.cylinder('power-button', mat('orange'), 0.025, 0.018, [0.32, 1.02, 0.29], [Math.PI / 2, 0, 0])
  for (const x of [-0.33, 0.33]) for (const z of [-0.24, 0.24]) p.cylinder('rubber-foot', mat('rubber'), 0.035, 0.035, [x, 0.018, z])
  p.beam('cable', mat('rubber'), [0.2, 0.3, -0.28], [0.25, 0.03, -0.5], 0.012)
  p.g.name = 'standing-CRT-console'
  return { g: p.g, screen }
}
