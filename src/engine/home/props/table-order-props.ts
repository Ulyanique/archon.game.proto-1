import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, linen, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

/** Документы и сервировка на обеденно-рабочем столе: дорожка, Ордер №3-В с зажимом, очки, заварник и миска. */
export function buildTableOrderProps() {
  const p = new Parts()
  const dark = mat('dark')

  // Льняная настольная дорожка по центру столешницы (высота table = 0.78 м)
  p.box('table-runner', mat('cloth'), [1.38, 0.006, 0.28], [0, 0.783, -0.02])
  // Папка Ордера постоя №3-В с прижимной планкой, листами и карандашом
  p.box('order-folder', mat('orange'), [0.33, 0.016, 0.24], [0.22, 0.792, 0.14], [0, 0.16, 0])
  p.box('order-sheet', linen, [0.28, 0.012, 0.195], [0.23, 0.804, 0.15], [0, 0.22, 0])
  p.box('folder-clip', metal, [0.09, 0.016, 0.028], [0.1, 0.808, 0.12], [0, 0.16, 0])
  p.box('pencil', dark, [0.16, 0.008, 0.008], [0.03, 0.79, 0.19], [0, -0.35, 0])
  // Очки в тонкой оправе рядом с бумагами (штатный лист лежит в -0.35, 0.1)
  p.ring('glasses-lens-l', metal, 0.022, [-0.18, 0.792, 0.18], [Math.PI / 2, 0, 0])
  p.ring('glasses-lens-r', metal, 0.022, [-0.125, 0.792, 0.19], [Math.PI / 2, 0, 0])
  p.beam('glasses-bridge', metal, [-0.16, 0.792, 0.183], [-0.145, 0.792, 0.186], 0.003)
  // Заварочный чайничек, миска и блюдце с галетами
  p.cylinder('teapot-body', mat('rust'), 0.068, 0.095, [0.36, 0.832, -0.16])
  p.cylinder('teapot-lid', dark, 0.042, 0.02, [0.36, 0.888, -0.16])
  p.beam('teapot-spout', mat('rust'), [0.36, 0.83, -0.1], [0.32, 0.875, -0.06], 0.011, 0.7)
  p.cylinder('tin-bowl', metal, 0.085, 0.048, [0.08, 0.808, -0.18])
  p.cylinder('saucer', enamel, 0.075, 0.012, [-0.16, 0.792, -0.16])
  p.round('ration-biscuit', mat('orange'), [0.065, 0.016, 0.055], [-0.16, 0.805, -0.16], 0.005)

  batchStaticAssembly(p.g)
  return p.g
}
