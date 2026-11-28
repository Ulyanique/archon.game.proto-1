// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { EVENTS, EVENT_BY_ID, type EventDef, type EventKind } from './events/catalog'
export { eventNote, type ActiveEvent, type EventRecord } from './events/journal'
export { eventCooldownLeft, rollEvent } from './events/roll'
