import { useGame } from '../../../game/store'
import { audio } from '../../audio'

export function jobsAction() {
  return {
    prompt: () => 'Доска работ',
    act: () => {
      useGame.setState({ jobsOpen: true })
      audio.sfx('term')
    },
  }
}
