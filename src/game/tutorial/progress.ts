import { TUTORIAL, TUTORIAL_TOTAL, type TutorialStep } from './catalog'

/** Индекс текущего незакрытого шага (TUTORIAL_TOTAL — всё пройдено) */
export function tutorialProgress(flags: Record<string, any>): number {
  for (let i = 0; i < TUTORIAL.length; i++) if (!flags[TUTORIAL[i].flag]) return i
  return TUTORIAL_TOTAL
}

export function tutorialStep(flags: Record<string, any>): TutorialStep | null {
  const i = tutorialProgress(flags)
  return i < TUTORIAL_TOTAL ? TUTORIAL[i] : null
}
