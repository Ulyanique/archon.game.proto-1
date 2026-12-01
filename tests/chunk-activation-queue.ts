import assert from 'node:assert/strict'
import { ChunkActivationQueue } from '../src/engine/world/chunk-activation-queue'

const queue = new ChunkActivationQueue(),
  ran: string[] = []
function* jobs(owner: string, count: number) {
  for (let i = 0; i < count; i++) yield () => ran.push(`${owner}:${i}`)
}

queue.enqueue('a', jobs('a', 3))
queue.enqueue('b', jobs('b', 2))
assert.equal(queue.size, 2)
assert.equal(queue.update(1), 1)
assert.deepEqual(ran, ['a:0'])
assert.equal(queue.update(2), 2)
assert.deepEqual(ran, ['a:0', 'b:0', 'a:1'], 'multiple chunk jobs advance fairly by one task each')
assert.equal(queue.cancel('b'), true)
assert.equal(queue.cancel('missing'), false)
assert.equal(queue.update(8), 1)
assert.deepEqual(ran, ['a:0', 'b:0', 'a:1', 'a:2'])
assert.equal(queue.size, 1, 'completed generator is retired on the following bounded queue turn')
assert.equal(queue.update(8), 0)
assert.equal(queue.size, 0)

queue.enqueue('replaced', jobs('old', 2))
queue.enqueue('replaced', jobs('new', 1))
assert.equal(queue.update(4), 1)
assert.deepEqual(ran.at(-1), 'new:0', 'replacing owner work invalidates its stale iterator')
assert.equal(queue.update(1), 0)
assert.equal(queue.size, 0)

queue.enqueue('clear-a', jobs('clear-a', 3))
queue.enqueue('clear-b', jobs('clear-b', 3))
queue.clear()
assert.equal(queue.size, 0)
assert.equal(queue.update(3), 0)
console.log('CHUNK ACTIVATION QUEUE OK: bounded fair tasks, cancel/replacement/clear ownership')
