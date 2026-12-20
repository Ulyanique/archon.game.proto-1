import { useState } from 'react'
import { SavesPane } from '../saves'
import { SettingsTab } from './settings'

export function SystemTab({ pause }: { pause?: boolean }) {
  const [section, setSection] = useState<'saves' | 'settings'>('saves')
  return (
    <div className="h-full flex flex-col">
      <div className="flex gap-1 mb-3">
        <button className={`btn ${section === 'saves' ? 'good' : ''}`} onClick={() => setSection('saves')}>
          Сохранения и выход
        </button>
        <button className={`btn ${section === 'settings' ? 'good' : ''}`} onClick={() => setSection('settings')}>
          Настройки
        </button>
      </div>
      <div className="flex-1 overflow-y-auto min-h-0">{section === 'saves' ? <SavesPane pause={pause} /> : <SettingsTab />}</div>
    </div>
  )
}
