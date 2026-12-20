import assert from 'node:assert/strict'
import { createEditorHistory } from '../tools/level-editor-history'

type Doc = { value: number; nested: { label: string } }
const clone = (value: Doc): Doc => structuredClone(value)
const history = createEditorHistory(clone, 3)
const state = (value: number): Doc => ({ value, nested: { label: `state-${value}` } })

assert.equal(history.canUndo, false)
assert.equal(history.canRedo, false)
assert.equal(history.undo(state(0)), undefined)
assert.equal(history.redo(state(0)), undefined)

const first = state(1)
history.push(first)
first.nested.label = 'mutated-after-snapshot'
history.push(state(2))
assert.equal(history.canUndo, true)

const undone = history.undo(state(3))!
assert.deepEqual(undone, state(2))
assert.equal(history.canUndo, true)
assert.equal(history.canRedo, true)
assert.deepEqual(history.undo(undone), state(1))
assert.equal(history.canUndo, false)
assert.deepEqual(history.redo(state(2)), state(2))
assert.deepEqual(history.redo(state(3)), state(3))
assert.equal(history.canRedo, false)

history.undo(state(2))
history.push(state(10))
assert.equal(history.canRedo, false, 'a new edit discards the redo branch')

const snapshot = history.snapshot()
history.push(state(11))
history.clear()
history.restore(snapshot)
assert.equal(history.canUndo, true)
assert.deepEqual(history.undo(state(12)), state(10))

history.clear()
history.push(state(0))
history.push(state(1))
history.push(state(2))
history.push(state(3))
assert.deepEqual(history.undo(state(4)), state(3))
assert.deepEqual(history.undo(state(3)), state(2))
assert.deepEqual(history.undo(state(2)), state(1))
assert.equal(history.undo(state(1)), undefined, 'history respects its snapshot limit')

history.push(state(20))
history.discardLast()
assert.equal(history.canUndo, false)
assert.throws(() => createEditorHistory(clone, 0), RangeError)

console.log('level editor bounded undo/redo history passed')
