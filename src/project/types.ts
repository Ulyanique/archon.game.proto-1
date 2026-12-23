export type MenuAction = 'new' | 'continue' | 'load' | 'settings' | 'controls' | 'about' | 'editor'
export interface MenuItem { action: MenuAction; label: string; hint: string; visible: boolean }
export interface ProjectMenu { title: string; tagline: string; intro: string; badge: string; status: string; accent: string; veil: number; items: MenuItem[] }
/** Настройки игры целиком: меню и сцена, с которой начинается новая игра. */
export interface ProjectDocument { format: 'archon-project'; version: 1; startScene: string | null; menu: ProjectMenu }

export const DEFAULT_PROJECT: ProjectDocument = {
  format: 'archon-project', version: 1, startScene: null,
  menu: {
    title: 'ARCHON', tagline: 'Мир, который можно зачистить', intro: 'Процедурный мир · Свобода выбора · Физика Rapier', badge: 'ПОСТЦИВИЛИЗАЦИОННАЯ RPG', status: 'УЗЕЛ СВЯЗИ · КАНАЛ 7', accent: '#c6a25f', veil: 0,
    items: [
      { action: 'new', label: 'Новая игра', hint: 'Начать сразу за стандартного персонажа', visible: true },
      { action: 'continue', label: 'Продолжить', hint: '', visible: true },
      { action: 'load', label: 'Загрузить игру', hint: '', visible: true },
      { action: 'settings', label: 'Настройки', hint: '', visible: true },
      { action: 'controls', label: 'Управление', hint: 'Клавиатура, мышь и основные действия', visible: true },
      { action: 'about', label: 'О проекте', hint: 'Мир и возможности ARCHON', visible: true },
      { action: 'editor', label: 'Редактор ARCHON', hint: 'Сцены, модели, материалы, логика и меню игры', visible: true },
    ],
  },
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const text = (value: unknown, max: number) => typeof value === 'string' && value.length <= max
export function projectProblem(value: unknown): string | null {
  if (!record(value) || value.format !== 'archon-project' || value.version !== 1) return 'это не файл проекта ARCHON'
  if (value.startScene !== null && !(typeof value.startScene === 'string' && /^[\w.-]{1,80}$/.test(value.startScene))) return 'неверная стартовая сцена'
  const menu = value.menu
  if (!record(menu) || !['title', 'tagline', 'intro', 'badge', 'status'].every((key) => text(menu[key], 160)) || !/^#[0-9a-f]{6}$/i.test(String(menu.accent)) || typeof menu.veil !== 'number' || menu.veil < 0 || menu.veil > 1) return 'неверные тексты меню'
  const actions = DEFAULT_PROJECT.menu.items.map((item) => item.action)
  if (!Array.isArray(menu.items) || menu.items.length !== actions.length || !menu.items.every((item) => record(item) && actions.includes(item.action as MenuAction) && text(item.label, 80) && text(item.hint, 160) && typeof item.visible === 'boolean') || new Set(menu.items.map((item) => (item as MenuItem).action)).size !== actions.length) return 'неверные пункты меню'
  // Без пункта «Новая игра» в игру нельзя войти.
  return (menu.items as MenuItem[]).find((item) => item.action === 'new')!.visible ? null : 'пункт «Новая игра» нельзя скрыть'
}
