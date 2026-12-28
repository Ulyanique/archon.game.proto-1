import type { MenuAction, ProjectMenu } from '../../project/types'

export interface TitleRow { code: string; need: boolean; act: () => void; label: string; hint: string }
export interface RowSource { action: MenuAction | 'surface'; code: string; need: boolean; act: () => void; label?: string; hint?: string; context: string }

/** Тексты и видимость приходят из проекта, доступность и действия — из состояния игры. */
export function titleRows(menu: ProjectMenu, sources: readonly RowSource[]): (TitleRow & { context: string })[] {
  return sources.flatMap((source) => {
    const item = menu.items.find((entry) => entry.action === source.action)
    if (item && !item.visible) return []
    return [{ code: source.code, need: source.need, act: source.act, label: source.label ?? item?.label ?? '', hint: source.hint ?? item?.hint ?? '', context: source.context }]
  })
}
