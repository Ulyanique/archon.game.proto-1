interface SpatialOutput {
  nodes: AudioNode[]
  activeVoices: number
}

const spatialOutputs = new WeakMap<AudioNode, SpatialOutput>()

/** Remember the per-sound panner chain so it can be disconnected after its last source ends. */
export function registerSpatialOutput(output: AudioNode, nodes: AudioNode[]) {
  spatialOutputs.set(output, { nodes, activeVoices: 0 })
}

/** Disconnect a one-shot's private nodes on end; spatial chains die with their final voice. */
export function trackOneShot(output: AudioNode, source: AudioScheduledSourceNode, nodes: AudioNode[]) {
  const spatial = spatialOutputs.get(output)
  if (spatial) spatial.activeVoices++
  source.onended = () => {
    safeDisconnect(source)
    for (const node of nodes) safeDisconnect(node)
    if (!spatial) return
    spatial.activeVoices--
    if (spatial.activeVoices === 0) {
      for (const node of spatial.nodes) safeDisconnect(node)
      spatialOutputs.delete(output)
    }
  }
}

function safeDisconnect(node: AudioNode) {
  try {
    node.disconnect()
  } catch {
    // A browser may already have disconnected a node during context teardown.
  }
}
