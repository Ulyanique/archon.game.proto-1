import * as THREE from 'three'
export interface FurnitureMeshContext {
  g: THREE.Group
  wood: THREE.Material
  woodDark: THREE.Material
  steel: THREE.Material
  dark: THREE.Material
  cloth: THREE.Material
  rust: THREE.Material
  markLight: (l: THREE.PointLight, kind: string) => void
}
