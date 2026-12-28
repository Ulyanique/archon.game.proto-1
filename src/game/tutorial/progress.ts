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

/** Пропуск только прячет подсказки: сделанные шаги остаются сделанными. */
export function skippedTutorial<T extends Record<string, any>>(flags: T): T {
  return { ...flags, tut_done: true }
}

/** Обучение с первого шага. Остальные флаги игры не трогаем. */
export function restartedTutorial<T extends Record<string, any>>(flags: T): T {
  const next: Record<string, any> = { ...flags }
  for (const { flag } of TUTORIAL) delete next[flag]
  delete next.tut_done
  return next as T
}
