import { useState } from 'react'
import { SavesPane } from '../saves'
import { SettingsTab } from './settings'
import { TeleportPane } from './teleport'

type Section = 'saves' | 'settings' | 'teleport'
const SECTIONS: { id: Section; name: string }[] = [
  { id: 'saves', name: 'Сохранения и выход' },
  { id: 'settings', name: 'Настройки' },
  { id: 'teleport', name: 'Телепорт' },
]

export function SystemTab({ pause }: { pause?: boolean }) {
  const [section, setSection] = useState<Section>('saves')
  return (
    <div className="h-full flex flex-col">
      <div className="flex gap-1 mb-3">
        {SECTIONS.map((s) => (
          <button key={s.id} className={`btn ${section === s.id ? 'good' : ''}`} onClick={() => setSection(s.id)}>
            {s.name}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto min-h-0">
        {section === 'saves' && <SavesPane pause={pause} />}
        {section === 'settings' && <SettingsTab />}
        {section === 'teleport' && <TeleportPane />}
      </div>
    </div>
  )
}
