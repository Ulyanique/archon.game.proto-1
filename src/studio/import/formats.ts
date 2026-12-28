import type * as THREE from 'three'

type Parse = (bytes: ArrayBuffer, resolve: (name: string) => string) => Promise<THREE.Object3D>
const text = (bytes: ArrayBuffer) => new TextDecoder().decode(bytes)
async function manager(resolve: (name: string) => string) { const { LoadingManager } = await import('three'); const value = new LoadingManager(); value.setURLModifier((url) => (/^(data|blob):/.test(url) ? url : resolve(url))); return value }
const meshOf = async (geometry: THREE.BufferGeometry) => { const { Mesh, MeshStandardMaterial } = await import('three'); if (!geometry.getAttribute('normal')) geometry.computeVertexNormals(); return new Mesh(geometry, new MeshStandardMaterial({ color: '#b8b3a8', roughness: 0.75, vertexColors: !!geometry.getAttribute('color') })) }
/** Асинхронные текстуры должны загрузиться до упаковки в GLB, иначе модель сохранится белой. */
async function settled(value: THREE.LoadingManager, act: () => THREE.Object3D): Promise<THREE.Object3D> {
  let object!: THREE.Object3D
  await new Promise<void>((done) => { let began = false; value.onStart = () => { began = true }; value.onLoad = () => done(); object = act(); setTimeout(() => { if (!began) done() }, 60); setTimeout(done, 15000) })
  return object
}

/** Каждый загрузчик — отдельный чанк: студия не тянет форматы, которыми не пользуются. */
export const FORMATS: Record<string, { name: string; parse: Parse }> = {
  glb: { name: 'glTF', parse: async (bytes, resolve) => {
    const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/loaders/DRACOLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')])
    const draco = new DRACOLoader()
    if (typeof document !== 'undefined' && document.baseURI) {
      draco.setDecoderPath({
        js: new URL('./decoders/draco/draco_wasm_wrapper.js', document.baseURI).href,
        wasm: new URL('./decoders/draco/draco_decoder.wasm', document.baseURI).href,
      })
    }
    try { const gltf = await new GLTFLoader(await manager(resolve)).setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, ''); return gltf.scene } finally { draco.dispose() }
  } },
  fbx: { name: 'FBX', parse: async (bytes, resolve) => { const [{ FBXLoader }, value] = await Promise.all([import('three/examples/jsm/loaders/FBXLoader.js'), manager(resolve)]); return settled(value, () => new FBXLoader(value).parse(bytes, '')) } },
  obj: { name: 'OBJ', parse: async (bytes, resolve) => {
    const [{ OBJLoader }, { MTLLoader }, value] = await Promise.all([import('three/examples/jsm/loaders/OBJLoader.js'), import('three/examples/jsm/loaders/MTLLoader.js'), manager(resolve)])
    const source = text(bytes), library = source.match(/^mtllib\s+(.+)$/m)?.[1]?.trim(), url = library && resolve(library)
    const materials = url?.startsWith('blob:') ? await fetch(url).then((response) => response.text()) : null
    return settled(value, () => { const loader = new OBJLoader(value); if (materials) { const set = new MTLLoader(value).parse(materials, ''); set.preload(); loader.setMaterials(set) } return loader.parse(source) })
  } },
  stl: { name: 'STL', parse: async (bytes) => meshOf(new (await import('three/examples/jsm/loaders/STLLoader.js')).STLLoader().parse(bytes)) },
  ply: { name: 'PLY', parse: async (bytes) => meshOf(new (await import('three/examples/jsm/loaders/PLYLoader.js')).PLYLoader().parse(bytes)) },
  dae: { name: 'Collada', parse: async (bytes, resolve) => { const [{ ColladaLoader }, value] = await Promise.all([import('three/examples/jsm/loaders/ColladaLoader.js'), manager(resolve)]); return settled(value, () => { const result = new ColladaLoader(value).parse(text(bytes), ''); if (!result) throw new Error('Файл Collada не прочитан'); return result.scene }) } },
  '3mf': { name: '3MF', parse: async (bytes) => new (await import('three/examples/jsm/loaders/3MFLoader.js')).ThreeMFLoader().parse(bytes) },
  '3ds': { name: '3DS', parse: async (bytes, resolve) => { const [{ TDSLoader }, value] = await Promise.all([import('three/examples/jsm/loaders/TDSLoader.js'), manager(resolve)]); return settled(value, () => new TDSLoader(value).parse(bytes, '')) } },
  usdz: { name: 'USD', parse: async (bytes) => new (await import('three/examples/jsm/loaders/USDLoader.js')).USDLoader().parse(bytes) as THREE.Object3D },
  wrl: { name: 'VRML', parse: async (bytes) => new (await import('three/examples/jsm/loaders/VRMLLoader.js')).VRMLLoader().parse(text(bytes), '') },
}
const ALIASES: Record<string, string> = { gltf: 'glb', usd: 'usdz', usda: 'usdz', usdc: 'usdz', vrml: 'wrl' }
export const formatOf = (file: string) => { const extension = file.split('.').pop()!.toLowerCase(); return FORMATS[ALIASES[extension] ?? extension] ?? null }
export const MODEL_EXTENSIONS = [...Object.keys(FORMATS), ...Object.keys(ALIASES)]
/** Форматы, где единица — миллиметр или ось вверх Z. */
export const isZUp = (file: string) => /\.(stl|3mf|3ds)$/i.test(file)
