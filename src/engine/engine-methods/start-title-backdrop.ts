import { useGame } from '../../game/store'
import type { Engine } from '../engine'
import { TitleBackdrop } from '../titlebg'
export async function EngineStartTitleBackdrop(this: Engine): Promise<void> {
  try {
    const b = new TitleBackdrop()
    await b.build()
    b.resize(window.innerWidth, window.innerHeight)
    this.titleBg = b
    useGame.setState({ titleReady: true })
  } catch (e) {
    console.warn('Фон заголовка недоступен', e)
  }
}
