import assert from 'node:assert/strict'
import { suggestLevelCopyName, suggestNewLevelName } from '../tools/level-editor-file-names'

assert.equal(suggestNewLevelName([]), 'new-level')
assert.equal(suggestNewLevelName(['new-level']), 'new-level-2', 'a user-owned default filename is skipped')
assert.equal(suggestNewLevelName(['new-level', 'new-level-2']), 'new-level-3')
assert.equal(suggestNewLevelName([], 'custom-level'), 'custom-level')
assert.equal(suggestNewLevelName([], '../unsafe'), 'level', 'invalid fallback bases are replaced')
assert.equal(suggestLevelCopyName('starter-bunker', []), 'starter-bunker-copy')
assert.equal(suggestLevelCopyName('starter-bunker', ['starter-bunker-copy']), 'starter-bunker-copy-2')
const longBase = 'x'.repeat(64)
const longCopy = suggestLevelCopyName(longBase, [])
assert.equal(longCopy.length, 64, 'copy names remain within the API filename limit')
assert.ok(longCopy.endsWith('-copy'))
console.log('level filename suggestions respect conflicts and repository length limits')
