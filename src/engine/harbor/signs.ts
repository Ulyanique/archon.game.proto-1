import * as THREE from 'three'
import { HARBORS } from './layout'
import { X } from '../ctx'
import { Parts, batchStaticAssembly } from '../assemblies'
import { label } from '../assemblies/label'
import { mat } from '../materials'
import { addInteract, objs } from '../interact/registry'
import { G, useGame } from '../../game/store'
export function spawnHarborSigns(cx: number, cz: number, key: string) {
  for (const h of HARBORS) {
    const x = h.x + 4,
      z = h.z - 1.02
    if (Math.floor(x / 64) !== cx || Math.floor(z / 64) !== cz) continue
    const p = new Parts()
    p.box('bolted-sign', mat('metal'), [1.1, 0.75, 0.05], [0, 0, 0])
    p.box('landing-name', label(h.name.toUpperCase()), [1.04, 0.2, 0.01], [0, 0.2, 0.032])
    p.box(
      'landing-directions',
      label(h.id === 'coast:0' ? 'ПРОМЕРНЫЙ ПОСТ · 240 м ЮГ' : 'СТОЯНКА · 240 м СЕВЕР'),
      [1.04, 0.17, 0.01],
      [0, -0.04, 0.032],
    )
    p.box('landing-safety', label('МАЛЫЙ ХОД · ШВАРТОВЫ · ВЫХОД'), [1.04, 0.12, 0.01], [0, -0.24, 0.032])
    batchStaticAssembly(p.g)
    p.g.position.set(x, h.y + 1.25, z)
    X.scene.add(p.g)
    objs(key).meshes.push(p.g)
    addInteract(key, {
      id: `${h.id}:notice`,
      kind: 'notice',
      radius: 0.7,
      pos: () => new THREE.Vector3(x, h.y + 1.25, z + 0.1),
      prompt: () => `Прочесть: ${h.name}`,
      act: () => {
        const s = G()
        useGame.setState({ flags: { ...s.flags, 'coast:directions': true } })
        s.note(
          'Береговая линия: два рабочих причала в 240 м друг от друга. Катер у северной стоянки. W/S — ход/реверс, A/D — поворот, Space — швартовы у причала, V — вид, E — выход после швартовки. На мелководье сбавьте ход.',
          'good',
        )
      },
    })
  }
}
