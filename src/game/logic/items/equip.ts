import { G, useGame } from '../../store'
import { bus } from '../bus'
import { hasItem } from '../inventory'

export function equipWeapon(id: string) {
  const s = G()
  if (id !== 'fists' && !hasItem(id)) return
  if (id === s.equipped.weapon) return
  // в тактическом режиме смена оружия стоит 1 AP (кроме выхода в тактику без оружия)
  if (s.tactical && s.equipped.weapon !== 'fists') {
    if (s.ap < 1) {
      s.note('Недостаточно AP на смену оружия', 'warn')
      return
    }
    useGame.setState({ ap: s.ap - 1 })
  }
  useGame.setState({ equipped: { ...s.equipped, weapon: id } })
  bus.emit('equip')
}
