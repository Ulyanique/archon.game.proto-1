import type * as THREE from 'three'
import { noiseMap } from '../textures/noise-map'
import { reliefMap } from '../textures/relief'
import { LAND_GLSL } from './land-surface'

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]

/**
 * Земля вблизи и вдали одним шейдером. Крупные пятна не дают увидеть повтор рисунка, песок
 * сменяется растрескавшейся глиной, крутой склон обнажает скалу, а камешки и трещины имеют
 * настоящие нормали: на низком солнце у них появляются свет и тень.
 */
export function groundDetail(shader: Shader) {
  Object.assign(shader.uniforms, {
    gNoise: { value: noiseMap() }, gSoil: { value: reliefMap('soil') }, gClay: { value: reliefMap('clay') }, gRock: { value: reliefMap('rock') },
  })
  shader.vertexShader = 'attribute vec4 land; varying vec4 vLand; varying vec3 vGround; varying vec3 vGroundUp;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.)).xyz; vGroundUp = mat3(modelMatrix) * objectNormal; vLand = vec4(land.xyz, 1. - land.w);',
  )
  shader.fragmentShader = /* glsl */ `varying vec4 vLand; varying vec3 vGround; varying vec3 vGroundUp;
uniform sampler2D gNoise, gSoil, gClay, gRock;
vec3 gSlope; float gRough; float gBare;
${LAND_GLSL}` + shader.fragmentShader
    .replace('#include <map_fragment>', /* glsl */ `
  {
    vec2 g = vGround.xz;
    vec4 land = vec4(vLand.xy, max(vLand.z, 0.), vLand.w);
    float wood = max(-vLand.z, 0.);
    vec3 up = normalize(vGroundUp);
    float far = length(vViewPosition);
    // Три масштаба пятен: сотни метров, десятки и единицы.
    float m1 = texture2D(gNoise, g / 167.).r, m2 = texture2D(gNoise, g / 41. + .31).r, m3 = texture2D(gNoise, g / 7.3 + .67).g;
    float crackedLand = smoothstep(.5, .64, m1 * .55 + m2 * .5) * smoothstep(.95, .99, up.y) * (1. - wood);
    // Две повёрнутые выборки, смешанные шумом: шов и повтор плитки не читаются.
    vec4 soilA = texture2D(gSoil, g / 2.9), soilB = texture2D(gSoil, mat2(.7986, .6018, -.6018, .7986) * g / 4.7 + .37);
    vec4 soil = mix(soilA, soilB, smoothstep(.35, .65, m3));
    vec4 clay = texture2D(gClay, g / 6.1 + (m2 - .5) * .12);
    float steep = 1. - smoothstep(.74, .9, up.y + (m3 - .5) * .12);
    // Три проекции по осям: на откосе любого направления рисунок скалы не растягивается.
    vec3 face = pow(abs(up), vec3(5.)); face /= face.x + face.y + face.z;
    vec4 rock = texture2D(gRock, g / 5.3) * face.y + texture2D(gRock, vGround.zy / 5.3) * face.x + texture2D(gRock, vGround.xy / 5.3) * face.z;
    // Второй масштаб ломает повтор плитки: издали видны промоины, вблизи — сколы.
    vec4 cliff = texture2D(gRock, g / 23.) * face.y + texture2D(gRock, vGround.zy / vec2(17., 31.)) * face.x + texture2D(gRock, vGround.xy / vec2(17., 31.)) * face.z;
    rock = mix(rock, cliff, .3 + .35 * smoothstep(15., 90., far));
    vec3 sand = mix(vec3(.205, .142, .086), vec3(.315, .23, .142), clamp(m2 * .75 + soil.b * .5 - .1, 0., 1.));
    sand *= .74 + soil.b * .6;
    sand = mix(sand, mix(vec3(.115, .085, .058), vec3(.25, .186, .124), texture2D(gNoise, g * .9).a), soil.a * .6);
    vec3 dry = mix(vec3(.22, .155, .1), vec3(.34, .255, .17), clay.b) * mix(1., .28, clay.a);
    dry = mix(dry, sand, (1. - clay.b) * .35 * (1. - clay.a));
    vec3 stone = mix(vec3(.12, .088, .062), vec3(.33, .25, .18), rock.b) * mix(1., .5, rock.a);
    // Стол: пласты разной толщины идут по высоте, осыпь под ними красит песок в их цвет.
    float mesa = land.w;
    stone = mix(stone, landStrata(vGround.y, m1, m3, rock) , mesa);
    sand *= mix(vec3(1.), vec3(1.2, .84, .68), mesa);
    dry *= mix(vec3(1.), vec3(1.16, .86, .7), mesa);
    float bare = max(steep, 0.) * (1. - land.x * .85);
    vec3 earth = mix(mix(sand, dry, crackedLand), stone, bare);
    earth = mix(earth, landLitter(g, m1, m2, m3, soil), wood * (1. - bare * .7));
    earth = landEarth(earth, land, m1, m2, m3, soil, clay, bare);
    earth *= mix(.72, 1.24, m1) * mix(.86, 1.1, m3);
    diffuseColor.rgb = earth;
    float smoothGround = max(land.x * .8, land.z * .35);
    vec4 relief = mix(mix(soil, clay, max(crackedLand * (1. - smoothGround), land.y)), rock, bare);
    float keep = 1. - smoothstep(25., 130., far) * .8;
    gSlope = vec3((relief.rg * 2. - 1.) * mix(1.15 * (1. - smoothGround * .8), 1.5, bare) * keep, 0.);
    gSlope.xy += landRipples(g, m2, m3, far) * land.x * (1. - bare) * up.y;
    gRough = mix(.97, .86, max(soil.a * (1. - crackedLand), bare * .6));
    // Сплавленный песок и мокрая соль блестят пятнами.
    gRough = mix(gRough, .46, landGlass(m1, m2, m3) * land.z * (1. - bare));
    gRough = mix(gRough, .62, land.y * (1. - bare) * smoothstep(.45, .7, m2));
    gBare = bare;
  }`)
    // Цвет вершин раньше был самим цветом земли; теперь это оттенок места: мох, берег, радиация.
    .replace('#include <color_fragment>', '#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)\ndiffuseColor.rgb *= mix(vec3(1.), vColor.rgb * 1.75, .8);\n#endif')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRough;')
    .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
  {
    // Базис по мировым осям: у рельефа нет развёртки, а нормаль камешка лежит вдоль X и Z.
    vec3 gx = normalize((viewMatrix * vec4(1., 0., 0., 0.)).xyz), gz = normalize((viewMatrix * vec4(0., 0., 1., 0.)).xyz);
    vec3 tangent = normalize(gx - normal * dot(gx, normal) + 1e-5), across = normalize(gz - normal * dot(gz, normal) + 1e-5);
    normal = normalize(normal + (tangent * gSlope.x + across * gSlope.y) * faceDirection);
  }`)
}
export const GROUND_KEY = 'ground-detail-v3'
