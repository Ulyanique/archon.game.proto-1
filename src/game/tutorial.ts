// Обучение в хабе: 9 шагов, по одному на ключевую механику.
// Шаги засчитываются флагами (их ставят движок/логика), поэтому система не зависит
// от React и проверяется тестами как чистая функция.

export interface TutorialStep { id: string; text: string; hint: string; flag: string }

export const TUTORIAL: TutorialStep[] = [
  { id: 'move', text: 'Осмотритесь: пройдите первые метры по пустоши', hint: 'WASD — движение, Shift — бег, Ctrl — присед', flag: 'tut_move' },
  { id: 'menu', text: 'Откройте меню и загляните в раздел «Персонаж»', hint: 'Tab — меню, Esc — пауза', flag: 'tut_menu' },
  { id: 'talk', text: 'Поговорите с кем-нибудь у Гейта', hint: 'E — взаимодействие. Кроув стоит у ворот', flag: 'tut_talk' },
  { id: 'aim', text: 'Проверьте оружие: сделайте пробный выстрел в безопасном направлении', hint: 'ПКМ — прицеливание, ЛКМ — огонь. Не стреляйте в жителей.', flag: 'tut_shot' },
  { id: 'tactical', text: 'Включите тактический режим', hint: 'Q — замедление времени и AP, V — часть тела', flag: 'tut_tac' },
  { id: 'grab', text: 'Поднимите предмет: возьмите груз или обыщите контейнер', hint: 'F — схватить физический объект, ЛКМ — бросить', flag: 'tut_grab' },
  { id: 'quest', text: 'Возьмите первое задание', hint: 'Задания ищите в разговорах и на доске работ', flag: 'tut_quest' },
  { id: 'jobs', text: 'Откройте доску работ у ворот', hint: 'Доска у южного входа в поселение: заказы на день, оплата кредитами', flag: 'tut_jobs' },
  { id: 'map', text: 'Отметьте на карте, куда идти (M)', hint: 'Карта: слои, фильтры и маркеры заданий', flag: 'tut_map' },
]

export const TUTORIAL_TOTAL = TUTORIAL.length

/** Индекс текущего незакрытого шага (TUTORIAL_TOTAL — всё пройдено) */
export function tutorialProgress(flags: Record<string, any>): number {
  for (let i = 0; i < TUTORIAL.length; i++) if (!flags[TUTORIAL[i].flag]) return i
  return TUTORIAL_TOTAL
}

export function tutorialStep(flags: Record<string, any>): TutorialStep | null {
  const i = tutorialProgress(flags)
  return i < TUTORIAL_TOTAL ? TUTORIAL[i] : null
}
