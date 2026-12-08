import { label } from '../label'
import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildSign({ p, kind }: KitMeshContext) {
  const text =
    (
      {
        'sign-workshop': 'МАСТЕРСКАЯ / ТГ-9',
        'sign-clinic': '+  МЕДПУНКТ',
        'sign-admin': 'РЕГИСТРАЦИЯ / 09',
        'sign-market': 'ОБМЕН И ПРИПАСЫ',
        'sign-bar': 'ДНО БОЧКИ',
        'sign-gate': 'ПРИЁМНАЯ — 9',
        'sign-residential': 'ЖИЛОЙ БЛОК / КОРПУС 2',
      } as Record<string, string>
    )[kind] ?? kind
  p.box('enamel-sign', metal, [2.8, 0.7, 0.07], [0, 0, 0])
  p.box('lettering', label(text), [2.72, 0.62, 0.005], [0, 0, 0.04])
  for (const x of [-1.3, 1.3]) p.cylinder('sign-bolt', enamel, 0.02, 0.016, [x, 0.26, 0.048], [Math.PI / 2, 0, 0])
}
