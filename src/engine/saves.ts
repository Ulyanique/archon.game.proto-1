// Совместимая точка входа. Реализация разнесена по профильным модулям.

export { migrate } from './saves/migration'
export { deleteSave, listSaves, readSave, writeSave } from './saves/slots'
export { SAVE_VERSION, type SaveMeta } from './saves/types'
