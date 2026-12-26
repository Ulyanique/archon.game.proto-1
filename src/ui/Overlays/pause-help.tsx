import { engine } from '../../engine/engine'
import { TUTORIAL_TOTAL, tutorialProgress } from '../../game/tutorial'
import { restartedTutorial, skippedTutorial } from '../../game/tutorial/progress'
import { G, useGame } from '../../game/store'

/** Помощь в паузе: выбраться из ловушки, пропустить обучение или вернуться к нему. */
export function PauseHelp() {
  const flags = useGame((state) => state.flags)
  const taught = !engine.sceneRuntime && flags.editor_level_preview !== true
  const free = () => {
    const note = engine.rescue.use(engine)
    engine.resume()
    G().note(note, 'info')
  }
  return (
    <div className="flex flex-wrap items-center gap-2 mb-3 text-xs text-stone-400" role="group" aria-label="Помощь">
      <button className="btn" onClick={free} title="Вернуться на несколько шагов назад. Машину поставит на колёса">
        Я застрял
      </button>
      <button className="btn" onClick={() => engine.photo.start()} title="Свободная камера, угол обзора и глубина резкости">
        Фоторежим
      </button>
      {taught &&
        (flags.tut_done ? (
          <button className="btn" onClick={() => useGame.setState({ flags: restartedTutorial(flags) })}>
            Пройти обучение заново
          </button>
        ) : (
          <>
            <button className="btn" onClick={() => useGame.setState({ flags: skippedTutorial(flags) })}>
              Пропустить обучение
            </button>
            <span>
              шаг {tutorialProgress(flags) + 1} из {TUTORIAL_TOTAL}
            </span>
          </>
        ))}
    </div>
  )
}
