import { G, useGame } from '../../game/store'

const FLAG = 'hint_headphones'
/** Один раз за игру, перед первым местом, где направление звука решает исход. */
export function suggestHeadphones(scary: () => boolean) {
  const { flags, settings, note } = G()
  if (flags[FLAG] || settings.volMaster <= 0 || settings.volSfx <= 0 || !scary()) return false
  useGame.setState({ flags: { ...flags, [FLAG]: true } })
  note('Здесь стоит слушать. В наушниках слышно, откуда идут шаги', 'info')
  return true
}
