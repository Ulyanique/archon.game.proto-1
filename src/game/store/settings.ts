import { type Settings } from './types'

export const DEFAULT_BINDINGS: Record<string, string> = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  crouch: 'ControlLeft',
  leanLeft: 'KeyZ',
  leanRight: 'KeyX',
  jump: 'Space',
  use: 'KeyE',
  reload: 'KeyR',
  inventory: 'KeyI',
  character: 'KeyC',
  map: 'KeyM',
  journal: 'KeyJ',
  menu: 'Tab',
  grab: 'KeyF',
  grenade: 'KeyG',
  tactical: 'KeyQ',
  aimpart: 'KeyV',
  vehicleCamera: 'KeyV',
  holster: 'KeyH',
  flash: 'KeyL',
  skills: 'KeyK',
  factions: 'KeyO',
  archive: 'KeyB',
}

export const BINDING_NAMES: Record<string, string> = {
  forward: 'Вперёд',
  back: 'Назад',
  left: 'Влево',
  right: 'Вправо',
  sprint: 'Бег',
  crouch: 'Приседание',
  leanLeft: 'Наклон влево',
  leanRight: 'Наклон вправо',
  jump: 'Прыжок',
  use: 'Взаимодействие',
  reload: 'Перезарядка',
  inventory: 'Инвентарь',
  character: 'Персонаж',
  map: 'Карта',
  journal: 'Журнал',
  menu: 'Быстрое меню',
  grab: 'Схватить объект',
  grenade: 'Бросить гранату',
  tactical: 'Тактический режим',
  aimpart: 'Часть тела (тактика)',
  vehicleCamera: 'Камера транспорта (за рулём)',
  holster: 'Убрать оружие',
  flash: 'Фонарь / фары багги',
  skills: 'Навыки',
  factions: 'Фракции',
  archive: 'Архив',
}

export const loadSettings = (): Settings => {
  const def: Settings = {
    quality: 'medium',
    fov: 75,
    sens: 1,
    sensAim: 0.6,
    invertY: false,
    accel: false,
    volMaster: 0.8,
    volMusic: 0.7,
    volSfx: 0.8,
    volAmb: 0.7,
    volVoice: 0.8,
    survival: 1,
    showMinimap: true,
    showCompass: true,
    showMarkers: true,
    showThreat: true,
    showFps: false,
    autosave: true,
    bindings: { ...DEFAULT_BINDINGS },
    shadows: true,
    traderCash: true,
    colorblind: 'none',
    uiScale: 1,
    noShake: false,
    noRush: false,
  }
  try {
    const raw = localStorage.getItem('archon.settings')
    if (raw) {
      const p = JSON.parse(raw)
      return { ...def, ...p, bindings: { ...DEFAULT_BINDINGS, ...(p.bindings || {}) } }
    }
  } catch {
    /* ignore */
  }
  return def
}
