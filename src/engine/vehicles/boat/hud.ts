import * as THREE from 'three'
import { G } from '../../../game/store'
import { HARBORS, berth } from '../../harbor/layout'
import type { Boat } from './entity'

export function formatBoatHud(b: Boat): string {
  const key = (a: string) => G().settings.bindings[a]?.replace('Key', '') ?? a
  const nearest = HARBORS.map((h) => {
    const a = berth(h)
    return { a, d: Math.hypot(a.x - b.current.x, a.z - b.current.z) }
  }).sort((a, b) => a.d - b.d)[0]
  const bearing = (Math.round((Math.atan2(nearest.a.x - b.current.x, -(nearest.a.z - b.current.z)) * 180) / Math.PI) + 360) % 360
  return `КАТЕР · ${Math.round(new THREE.Vector3().copy(b.physics.body.linvel()).length() * 3.6)} км/ч · ${b.suspended ? 'ГОТОВИТСЯ БЕРЕГ' : b.moored ? 'ШВАРТОВЫ' : 'ХОД'}${b.physics.shallow ? ' · МЕЛКО' : ''} · ${key('forward')}/${key('back')} ход/реверс · ${key('left')}/${key('right')} руль · ${key('jump')} швартовы · ${key('vehicleCamera')} вид · ${key('use')} выход · ПРИЧАЛ ${Math.round(nearest.d)} м / ${bearing}°`
}
