import assert from 'node:assert/strict'
import { BUNKER_FLOOR_Y, BUNKER_SPAWN, HOME_RESPAWN, isPlayerInHome } from '../src/game/home'
import { effectiveStreamingRadius, planChunkUpdates } from '../src/engine/world/streaming-methods/update-plan'

assert.equal(BUNKER_SPAWN.y, BUNKER_FLOOR_Y, 'new game starts at the bunker floor')
assert.equal(HOME_RESPAWN.y, BUNKER_FLOOR_Y, 'home respawn remains inside the bunker')
assert.equal(isPlayerInHome(BUNKER_SPAWN.x, BUNKER_SPAWN.y, BUNKER_SPAWN.z), true, 'bunker position counts as home for saves and companion logic')
assert.equal(effectiveStreamingRadius(4, 1), 1, 'bunker cap takes precedence over quality settings')
assert.equal(effectiveStreamingRadius(2, null), 2, 'ordinary worlds keep their quality radius')
const nearby = planChunkUpdates(0, 0, effectiveStreamingRadius(4, 1), 1, [])
assert.equal(nearby.ordered.length, 5, 'radius-one streaming plans only the center and four edge-adjacent chunks')
assert.equal(nearby.ordered.filter((chunk) => chunk.physical).length, 5, 'the small planned neighborhood remains collision-ready')
console.log('home bunker startup and bounded streaming passed')
