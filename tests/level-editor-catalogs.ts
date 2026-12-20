import assert from 'node:assert/strict'
import { PRIMITIVE_MODELS } from '../src/engine/level-editor/document'
import {
  EFFECT_TYPES,
  ENEMY_OPTIONS,
  INTERACTIVE_OPTIONS,
  ITEM_OPTIONS,
  KIT_MODELS,
  MODEL_LABELS,
  NPC_OPTIONS,
  defaultEffect,
  effectFieldOptions,
} from '../tools/level-editor-catalogs'

const optionIds = (options: Array<[string, string]>) => options.map(([id]) => id)
assert.equal(new Set(KIT_MODELS).size, KIT_MODELS.length, 'kit model IDs stay unique')
for (const model of [...PRIMITIVE_MODELS, ...KIT_MODELS, 'barrel', 'crate', 'pointLight', 'spotLight']) {
  assert.ok(MODEL_LABELS[model], `missing visible label for ${model}`)
}
for (const options of [ENEMY_OPTIONS, ITEM_OPTIONS, NPC_OPTIONS, ...Object.values(INTERACTIVE_OPTIONS)]) {
  assert.equal(new Set(optionIds(options)).size, options.length, 'catalog options stay unique')
}

const customQuests = {
  'quest-local': { title: 'Local quest', cat: 'Level', stages: { started: 'Started', done: 'Done' } },
}
assert.deepEqual(defaultEffect('flag'), { t: 'flag', k: 'new_flag', v: true })
assert.deepEqual(defaultEffect('quest', customQuests), { t: 'quest', id: 'quest-local', stage: 'started' })
assert.deepEqual(effectFieldOptions({ t: 'quest', id: 'quest-local', stage: 'started' }, 'id', customQuests), [['quest-local', 'Level · Local quest']])
assert.deepEqual(effectFieldOptions({ t: 'flag', k: 'flag', v: true }, 'v'), [['true', 'Включить'], ['false', 'Выключить']])
assert.equal(effectFieldOptions({ t: 'money', n: 1 }, 'n'), null)
assert.deepEqual(new Set(EFFECT_TYPES.map(([type]) => type)).size, EFFECT_TYPES.length)
for (const [type] of EFFECT_TYPES) assert.equal(defaultEffect(type).t, type)

console.log('level editor reusable option catalogs passed')
