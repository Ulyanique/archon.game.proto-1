export type ChunkActivationTask = () => void

type PendingActivation = {
  owner: string
  tasks: Iterator<ChunkActivationTask>
}

/** Fair per-frame scheduler for dynamic chunk content. Terrain collision can become
 * query-ready without synchronously spawning every nearby prop/model in one callback.
 */
export class ChunkActivationQueue {
  private readonly pending: PendingActivation[] = []
  private readonly byOwner = new Map<string, PendingActivation>()

  enqueue(owner: string, tasks: Iterable<ChunkActivationTask>) {
    this.cancel(owner)
    const activation = { owner, tasks: tasks[Symbol.iterator]() }
    this.byOwner.set(owner, activation)
    this.pending.push(activation)
  }

  cancel(owner: string) {
    const activation = this.byOwner.get(owner)
    if (!activation) return false
    this.byOwner.delete(owner)
    return true
  }

  update(budget = 1) {
    let spent = 0,
      scanned = this.pending.length
    while (spent < budget && scanned-- > 0) {
      const activation = this.pending.shift()!
      if (this.byOwner.get(activation.owner) !== activation) continue
      const task = activation.tasks.next()
      if (task.done) {
        this.byOwner.delete(activation.owner)
        continue
      }
      task.value()
      spent++
      this.pending.push(activation)
    }
    return spent
  }

  clear() {
    this.pending.length = 0
    this.byOwner.clear()
  }

  get size() {
    return this.byOwner.size
  }
}
