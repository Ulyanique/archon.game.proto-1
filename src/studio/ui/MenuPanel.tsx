import type { MenuItem, ProjectDocument, ProjectMenu } from '../../project/types'
import { DEFAULT_PROJECT } from '../../project/types'
import { saveProject } from '../state/session'
import { studio, useStudio } from '../state/store'
import { ColorRow, IconButton, NumberRow, Row, Section, SelectField, TextField } from './fields'
import { Icon } from './icons'

const update = (value: Partial<ProjectDocument>) => void saveProject({ ...studio().project, ...value })
const updateMenu = (value: Partial<ProjectMenu>) => update({ menu: { ...studio().project.menu, ...value } })

/** Главное меню игры и сцена новой игры. Каждая правка сразу видна в настоящем меню слева. */
export function MenuPanel() {
  const { menu, startScene } = useStudio((state) => state.project), scenes = useStudio((state) => state.scenes)
  const item = (index: number, value: Partial<MenuItem>) => updateMenu({ items: menu.items.map((entry, at) => (at === index ? { ...entry, ...value } : entry)) })
  const move = (index: number, shift: number) => { const items = [...menu.items], [entry] = items.splice(index, 1); items.splice(index + shift, 0, entry); updateMenu({ items }) }
  const line = (field: 'title' | 'tagline' | 'intro' | 'badge' | 'status', label: string) => <Row label={label}><TextField label={label} value={menu[field]} onChange={(value) => updateMenu({ [field]: value })} /></Row>
  return <>
    <Section title="Новая игра"><Row label="Начинается"><SelectField label="Стартовая сцена" value={startScene ?? ''} options={[['', 'Открытый мир ARCHON'], ...scenes.map((scene) => [scene.id, scene.name] as [string, string])]} onChange={(value) => update({ startScene: value || null })} /></Row></Section>
    <Section title="Тексты">{line('title', 'Название')}{line('tagline', 'Девиз')}{line('intro', 'Описание')}{line('badge', 'Метка')}{line('status', 'Статус')}</Section>
    <Section title="Вид"><ColorRow label="Акцент" value={menu.accent} onChange={(accent) => updateMenu({ accent })} /><NumberRow label="Затемнение фона" value={menu.veil} min={0} max={1} step={0.02} onEnd={() => {}} onChange={(veil) => updateMenu({ veil })} /></Section>
    <Section title="Пункты">{menu.items.map((entry, index) => <div className="st-menu-item" key={entry.action} data-off={!entry.visible}>
      <TextField label={`Пункт ${index + 1}`} value={entry.label} max={80} onChange={(label) => { if (label.trim()) item(index, { label: label.trim() }) }} />
      <button type="button" className="st-mini" data-up aria-label="Выше" disabled={index === 0} onClick={() => move(index, -1)}><Icon name="chevron" size={11} /></button><button type="button" className="st-mini" aria-label="Ниже" disabled={index === menu.items.length - 1} onClick={() => move(index, 1)}><Icon name="chevron" size={11} /></button>
      <IconButton icon={entry.visible ? 'eye' : 'hidden'} size={13} label={entry.action === 'new' ? 'Без этого пункта в игру не войти' : entry.visible ? 'Скрыть' : 'Показать'} disabled={entry.action === 'new'} onClick={() => item(index, { visible: !entry.visible })} />
    </div>)}<button type="button" className="st-link" onClick={() => update({ menu: DEFAULT_PROJECT.menu })}>Вернуть стандартное меню</button></Section>
  </>
}
