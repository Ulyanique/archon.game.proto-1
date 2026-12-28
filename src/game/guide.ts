import { GUIDE, type GuidePage } from './guide/pages'

export { GUIDE, type GuidePage } from './guide/pages'

const KEY_NAMES: Record<string, string> = {
  Space: 'Пробел', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
}
export const keyName = (code: string) => KEY_NAMES[code] ?? code.replace(/^(Key|Digit)/, '')

/** Подставляет клавиши игрока. Неизвестное действие остаётся как есть, чтобы опечатку было видно. */
export const guideLine = (line: string, bindings: Record<string, string>) =>
  line.replace(/\{(\w+)\}/g, (whole, action: string) => (bindings[action] ? keyName(bindings[action]) : whole))

/** Страницы, где есть все слова запроса: в заголовке, тексте или синонимах. */
export function findGuide(query: string): readonly GuidePage[] {
  const words = query.toLocaleLowerCase('ru').split(/\s+/).filter(Boolean)
  if (!words.length) return GUIDE
  return GUIDE.filter((page) => {
    const text = [page.title, page.also ?? '', ...page.lines].join(' ').toLocaleLowerCase('ru')
    return words.every((word) => text.includes(word))
  })
}
