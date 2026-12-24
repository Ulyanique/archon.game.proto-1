// Совместимая точка входа. Реализация разнесена по профильным модулям.

export { TUTORIAL, TUTORIAL_TOTAL, type TutorialStep } from './tutorial/catalog'
export { restartedTutorial, skippedTutorial, tutorialProgress, tutorialStep } from './tutorial/progress'
