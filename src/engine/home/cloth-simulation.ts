import * as THREE from 'three'

const COLUMNS = 27
const ROWS = 29
const NODE_COUNT = COLUMNS * ROWS
const SURFACE_VERTEX_COUNT = NODE_COUNT * 2
const MATTRESS_TOP = 0.772
const HALF_MATTRESS_W = 0.44
const QUILT_THICKNESS = 0.016

function smooth01(v: number) {
  const t = THREE.MathUtils.clamp(v, 0, 1)
  return t * t * (3 - 2 * t)
}

function nodeIndex(x: number, z: number) {
  return z * COLUMNS + x
}

/** Build a dense, softly draped quilt surface in its settled rest pose. */
export function createBedQuilt(material: THREE.Material) {
  const positions = new Float32Array(SURFACE_VERTEX_COUNT * 3)
  const uvs = new Float32Array(SURFACE_VERTEX_COUNT * 2)
  const indices: number[] = []

  for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLUMNS; x++) {
    const i = nodeIndex(x, z)
    const px = THREE.MathUtils.lerp(-0.54, 0.54, x / (COLUMNS - 1))
    const pz = THREE.MathUtils.lerp(-0.44, 0.89, z / (ROWS - 1))
    // The top stays on the mattress; only the portion outside its side edge rolls down.
    // This avoids the old surface cutting through the mattress while still giving the quilt a hem.
    const sideDrop = smooth01((Math.abs(px) - HALF_MATTRESS_W) / 0.1)
    const edge = sideDrop

    // Low, broad cloth undulations and gently padded quilt diamonds; all are part of
    // the rest shape, not animation, so the cover stays perfectly still in-game.
    const broadFolds = (0.006 * Math.sin(pz * 14 + px * 3.5) + 0.003 * Math.sin(pz * 27 - px * 7)) * (1 - edge * 0.8)
    const diagonalCrease = 0.009 * Math.exp(-Math.pow((pz - (0.48 + 0.07 * Math.sin(px * 7))) / 0.055, 2))
      - 0.006 * Math.exp(-Math.pow((pz - (0.59 + 0.05 * Math.sin(px * 6))) / 0.04, 2))
    const cornerGather = 0.008 * Math.exp(-Math.pow((Math.abs(px) - 0.35) / 0.11, 2) - Math.pow((pz - 0.34) / 0.2, 2)) * Math.sin(pz * 32 + px * 13)
    const diamondPadding = 0.003 * Math.sin(Math.PI * 8 * (px + 0.54) / 1.08) * Math.sin(Math.PI * 10 * (pz + 0.44) / 1.33) * (1 - edge)
    const drapeFold = edge * (0.006 * Math.sin(pz * 19 + px * 6) + 0.003 * Math.sin(pz * 33 - px * 9))
    const uncorrectedY = MATTRESS_TOP + 0.012 - edge * 0.16 + broadFolds + diagonalCrease + cornerGather + diamondPadding + drapeFold
    const py = Math.abs(px) <= HALF_MATTRESS_W ? Math.max(MATTRESS_TOP + 0.003, uncorrectedY) : uncorrectedY
    positions.set([px, py, pz], i * 3)
    positions.set([px, py - QUILT_THICKNESS, pz], (i + NODE_COUNT) * 3)
    const u = x / (COLUMNS - 1), v = z / (ROWS - 1)
    uvs.set([u, v], i * 2)
    uvs.set([u, v], (i + NODE_COUNT) * 2)

    if (x < COLUMNS - 1 && z < ROWS - 1) {
      const a = i, b = nodeIndex(x + 1, z), c = nodeIndex(x, z + 1), d = nodeIndex(x + 1, z + 1)
      const lower = NODE_COUNT
      // Top faces point up; the padded underside has the opposite winding.
      indices.push(a, c, b, b, c, d)
      indices.push(a + lower, b + lower, c + lower, b + lower, d + lower, c + lower)
    }
  }

  const addQuad = (a: number, b: number, c: number, d: number) => {
    indices.push(a, b, c, a, c, d)
  }
  for (let z = 0; z < ROWS - 1; z++) {
    const leftA = nodeIndex(0, z), leftB = nodeIndex(0, z + 1)
    const rightA = nodeIndex(COLUMNS - 1, z), rightB = nodeIndex(COLUMNS - 1, z + 1)
    addQuad(rightA, rightB, rightB + NODE_COUNT, rightA + NODE_COUNT)
    addQuad(leftA, leftA + NODE_COUNT, leftB + NODE_COUNT, leftB)
  }
  for (let x = 0; x < COLUMNS - 1; x++) {
    const frontA = nodeIndex(x, 0), frontB = nodeIndex(x + 1, 0)
    const backA = nodeIndex(x, ROWS - 1), backB = nodeIndex(x + 1, ROWS - 1)
    addQuad(frontA, frontB, frontB + NODE_COUNT, frontA + NODE_COUNT)
    addQuad(backA, backA + NODE_COUNT, backB + NODE_COUNT, backB)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()

  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'quilted-cover'
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.userData.ownedAssemblyGeometry = true
  mesh.userData.restingFabricSurface = true
  return mesh
}

/** Kept as a no-op for the existing fixture update hook: an undisturbed bed is static. */
export function updateBedQuilt(_dt: number) {
  // There is intentionally no ambient force or Verlet integration on this fabric.
}
