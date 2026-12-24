import { useStudio, edit } from '../state/store'
import { DEFAULT_WATER } from '../../engine/scene/factory'
import type { SceneLook, SceneSound, SceneWater, ScoreMood } from '../../engine/scene/types'
import { openLogic, createMaterial, removeMaterial } from '../state/commands'
import { setStudio } from '../state/store'
import { ColorRow, IconButton, NumberRow, Row, Section, SelectField } from './fields'
import { ScorePreview } from './ScorePreview'
import { Thumb } from './Thumb'

const TIMES = [['Рассвет', 6.4], ['Утро', 9], ['Полдень', 12.5], ['Вечер', 17.2], ['Закат', 18.1], ['Ночь', 23]] as const
const MOODS: readonly (readonly [ScoreMood, string])[] = [['wasteland', 'Пустошь'], ['shelter', 'Убежище'], ['ruins', 'Руины'], ['threat', 'Угроза'], ['none', 'Без музыки']]
const clock = (hours: number) => `${String(Math.floor(hours)).padStart(2, '0')}:${String(Math.floor((hours % 1) * 60)).padStart(2, '0')}`

function WaterRows({ water, change }: { water: SceneWater; change: (value: Partial<SceneWater>, key: string) => void }) {
  return <>
    <NumberRow label="Уровень" unit="м" value={water.level} min={-500} max={500} step={0.1} onChange={(level) => change({ level }, 'level')} />
    <NumberRow label="Волнение" hint="0 — пруд, 1 — шторм" value={water.waves} min={0} max={1} step={0.05} onChange={(waves) => change({ waves }, 'waves')} />
    <NumberRow label="Прозрачность" unit="м" value={water.clarity} min={0.2} max={60} step={0.5} onChange={(clarity) => change({ clarity }, 'clarity')} />
    <ColorRow label="Мелководье" value={water.shallow} onChange={(shallow) => change({ shallow }, 'shallow')} />
    <ColorRow label="Глубина" value={water.deep} onChange={(deep) => change({ deep }, 'deep')} />
  </>
}

export function WorldPanel() {
  const look = useStudio((state) => state.document?.look), sound = useStudio((state) => state.document?.sound), materials = useStudio((state) => state.document?.materials), nodes = useStudio((state) => state.document?.logic.nodes.length ?? 0)
  if (!look || !sound || !materials) return null
  const patch = (value: Partial<SceneLook>, key: string) => edit('Мир', (draft) => { draft.look = { ...draft.look, ...value } }, { key: `look:${key}` })
  const patchSound = (value: Partial<SceneSound>, key: string) => edit('Звук мира', (draft) => { draft.sound = { ...draft.sound, ...value } }, { key: `sound:${key}` })
  const amount = (field: keyof SceneLook, label: string, max: number, hint?: string) => <NumberRow label={label} hint={hint} value={look[field] as number} min={0} max={max} step={0.05} onChange={(value) => patch({ [field]: value }, field)} />
  return <>
    <Section title={`Время · ${clock(look.time)}`}>
      <input className="st-time" type="range" min={0} max={24} step={0.05} value={look.time} aria-label="Время суток" onChange={(event) => patch({ time: Number(event.target.value) }, 'time')} />
      <div className="st-chips">{TIMES.map(([name, time]) => <button key={name} type="button" aria-pressed={Math.abs(look.time - time) < 0.06} onClick={() => patch({ time }, 'time')}>{name}</button>)}</div>
      <NumberRow label="Ход времени" unit="ч/мин" hint="Сколько игровых часов проходит за минуту. 0 — время стоит" value={look.timeSpeed} min={0} max={240} step={0.1} onChange={(timeSpeed) => patch({ timeSpeed }, 'timeSpeed')} />
    </Section>
    <Section title="Свет">
      {amount('exposure', 'Экспозиция', 4)}{amount('sun', 'Солнце', 6)}<ColorRow label="Цвет солнца" value={look.sunColor} onChange={(sunColor) => patch({ sunColor }, 'sunColor')} />
      {amount('ambient', 'Рассеянный', 6)}<ColorRow label="Его цвет" value={look.ambientColor} onChange={(ambientColor) => patch({ ambientColor }, 'ambientColor')} />
    </Section>
    <Section title="Атмосфера">
      {amount('sky', 'Небо', 4)}<ColorRow label="Цвет неба" value={look.skyColor} onChange={(skyColor) => patch({ skyColor }, 'skyColor')} />
      {amount('fog', 'Туман', 12)}<ColorRow label="Цвет тумана" value={look.fogColor} onChange={(fogColor) => patch({ fogColor }, 'fogColor')} />
      {amount('storm', 'Буря', 1)}{amount('dust', 'Пыль в воздухе', 2)}
    </Section>
    <Section title="Вода" action={look.water ? <IconButton icon="close" size={13} label="Убрать воду" onClick={() => patch({ water: undefined }, 'water')} /> : <IconButton icon="plus" size={13} label="Добавить воду" onClick={() => patch({ water: { ...DEFAULT_WATER } }, 'water')} />}>
      {look.water && <WaterRows water={look.water} change={(value, key) => patch({ water: { ...look.water!, ...value } }, `water:${key}`)} />}
    </Section>
    <Section title="Звук и музыка">
      <Row label="Настроение"><SelectField label="Настроение" value={sound.mood} options={MOODS} onChange={(mood) => patchSound({ mood }, 'mood')} /></Row>
      <NumberRow label="Музыка" value={sound.music} min={0} max={2} step={0.05} onChange={(music) => patchSound({ music }, 'music')} />
      <NumberRow label="Ветер" value={sound.wind} min={0} max={2} step={0.05} onChange={(wind) => patchSound({ wind }, 'wind')} />
      <NumberRow label="Эхо помещения" value={sound.room} min={0} max={2} step={0.05} onChange={(room) => patchSound({ room }, 'room')} />
      <ScorePreview mood={sound.mood} volume={sound.music} />
    </Section>
    <Section title={`Материалы сцены · ${materials.length}`} action={<IconButton icon="plus" size={13} label="Новый материал" onClick={() => setStudio({ graph: { type: 'material', id: createMaterial() } })} />}>
      {materials.map((item) => <div className="st-slot" key={item.id}><button type="button" className="st-slot-thumb" onClick={() => setStudio({ graph: { type: 'material', id: item.id } })}><Thumb preview={{ graph: item.graph }} live /></button><button type="button" className="st-slot-name" onClick={() => setStudio({ graph: { type: 'material', id: item.id } })}>{item.name}</button><IconButton icon="close" size={12} label={`Удалить «${item.name}»`} onClick={() => removeMaterial(item.id)} /></div>)}
    </Section>
    <Section title="Логика"><div className="st-buttons"><button type="button" onClick={() => openLogic(null)}>{nodes ? `Логика уровня · ${nodes}` : 'Создать логику уровня'}</button></div></Section>
  </>
}
