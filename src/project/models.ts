import type * as THREE from 'three'
import { projectStorage } from './storage'
import { attachKtx2, configureDraco } from '../utils/decoders'
import { restoreLOD } from '../utils/lod'

const cache = new Map<string, Promise<THREE.Object3D>>()

/** Модель разбирается один раз; каждый объект получает копию узлов с общей геометрией и материалами. */
export async function loadModelAsset(id: string): Promise<THREE.Object3D> {
  let source = cache.get(id)
  if (!source) {
    source = (async () => {
      const [{ GLTFLoader }, { MeshoptDecoder }, { DRACOLoader }, bytes] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/libs/meshopt_decoder.module.js'),
        import('three/examples/jsm/loaders/DRACOLoader.js'),
        projectStorage.asset(id),
      ])
      const draco = new DRACOLoader()
      configureDraco(draco)
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(draco)
      await attachKtx2(loader)
      try {
        const scene = (await loader.parseAsync(bytes, '')).scene
        restoreLOD(scene)
        return scene
      } finally {
        draco.dispose()
      }
    })()
    cache.set(id, source)
    source.catch(() => cache.delete(id))
  }
  const { clone } = await import('three/examples/jsm/utils/SkeletonUtils.js')
  return clone(await source)
}
export const forgetModelAsset = (id: string) => cache.delete(id)
