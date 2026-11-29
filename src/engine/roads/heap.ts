// Small reusable binary min-heap: no O(n) open-list scan during alignment search.
export class MinHeap<T> {
  private items: { value: T; priority: number }[] = []
  get size() {
    return this.items.length
  }
  push(value: T, priority: number) {
    const item = { value, priority },
      a = this.items
    a.push(item)
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (a[p].priority <= priority) break
      a[i] = a[p]
      i = p
    }
    a[i] = item
  }
  pop(): T {
    const a = this.items,
      out = a[0].value,
      end = a.pop()!
    if (a.length) {
      let i = 0
      while (i * 2 + 1 < a.length) {
        let c = i * 2 + 1
        if (c + 1 < a.length && a[c + 1].priority < a[c].priority) c++
        if (a[c].priority >= end.priority) break
        a[i] = a[c]
        i = c
      }
      a[i] = end
    }
    return out
  }
}
