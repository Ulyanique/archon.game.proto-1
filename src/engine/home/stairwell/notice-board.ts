import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { linen, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

export function buildWardenNoticeBoard() {
  const p = new Parts()
  const wood = mat('wood')

  p.box('board-frame', wood, [1.06, 0.72, 0.032], [0, 1.56, 0.016])
  p.box('board-cork', mat('cloth'), [0.96, 0.62, 0.014], [0, 1.56, 0.03])
  p.box('board-title', label('КОРПУС 2 · ОБЪЯВЛЕНИЯ'), [0.68, 0.095, 0.008], [0, 1.8, 0.04])

  // Приколотые листы объявлений и предупреждение о лимите мощности
  const notes: readonly [number, number, number, number, 'orange' | 'rust' | 'green'][] = [
    [-0.28, 1.58, 0.22, 0.28, 'orange'],
    [0.02, 1.56, 0.26, 0.3, 'green'],
    [0.31, 1.59, 0.2, 0.24, 'rust'],
  ]
  for (const [nx, ny, nw, nh, pinCol] of notes) {
    p.box('notice-paper', linen, [nw, nh, 0.006], [nx, ny, 0.039], [0, 0, (nx > 0 ? -1 : 1) * 0.04])
    p.cylinder('notice-pin', mat(pinCol), 0.01, 0.012, [nx, ny + nh / 2 - 0.025, 0.044], [Math.PI / 2, 0, 0])
  }
  p.box('power-memo', mat('orange'), [0.24, 0.11, 0.007], [-0.26, 1.36, 0.04], [0, 0, 0.05])

  // Полочка для мела и крючки с запасными бирками ключей
  p.box('board-ledge', wood, [1.06, 0.028, 0.08], [0, 1.19, 0.04])
  for (const kx of [-0.34, -0.18, -0.02]) {
    p.ring('spare-key-ring', metal, 0.018, [kx, 1.13, 0.03])
    p.box('spare-key-tag', mat('rust'), [0.024, 0.045, 0.008], [kx, 1.09, 0.03])
  }

  batchStaticAssembly(p.g)
  return p.g
}
