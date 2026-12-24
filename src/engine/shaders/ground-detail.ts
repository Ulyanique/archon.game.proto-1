import type * as THREE from 'three'
import { noiseMap } from '../textures/noise-map'
import { reliefMap } from '../textures/relief'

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
  shader.vertexShader = 'varying vec3 vGround; varying vec3 vGroundUp;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.)).xyz; vGroundUp = mat3(modelMatrix) * objectNormal;',
  )
  shader.fragmentShader = /* glsl */ `varying vec3 vGround; varying vec3 vGroundUp;
uniform sampler2D gNoise, gSoil, gClay, gRock;
vec3 gSlope; float gRough; float gBare;
` + shader.fragmentShader
    .replace('#include <map_fragment>', /* glsl */ `
  {
    vec2 g = vGround.xz;
    vec3 up = normalize(vGroundUp);
    float far = length(vViewPosition);
    // Три масштаба пятен: сотни метров, десятки и единицы.
    float m1 = texture2D(gNoise, g / 167.).r, m2 = texture2D(gNoise, g / 41. + .31).r, m3 = texture2D(gNoise, g / 7.3 + .67).g;
    float crackedLand = smoothstep(.5, .64, m1 * .55 + m2 * .5) * smoothstep(.86, .97, up.y);
    // Две повёрнутые выборки, смешанные шумом: шов и повтор плитки не читаются.
    vec4 soilA = texture2D(gSoil, g / 2.9), soilB = texture2D(gSoil, mat2(.7986, .6018, -.6018, .7986) * g / 4.7 + .37);
    vec4 soil = mix(soilA, soilB, smoothstep(.35, .65, m3));
    vec4 clay = texture2D(gClay, g / 6.1 + (m2 - .5) * .12);
    float steep = 1. - smoothstep(.74, .9, up.y + (m3 - .5) * .12);
    vec2 side = abs(up.x) > abs(up.z) ? vGround.zy : vGround.xy;
    vec4 rock = mix(texture2D(gRock, g / 5.3), texture2D(gRock, side / 5.3), smoothstep(.55, .8, max(abs(up.x), abs(up.z))));
    vec3 sand = mix(vec3(.205, .142, .086), vec3(.315, .23, .142), clamp(m2 * .75 + soil.b * .5 - .1, 0., 1.));
    sand *= .74 + soil.b * .6;
    sand = mix(sand, mix(vec3(.115, .085, .058), vec3(.25, .186, .124), texture2D(gNoise, g * .9).a), soil.a * .6);
    vec3 dry = mix(vec3(.22, .155, .1), vec3(.34, .255, .17), clay.b) * mix(1., .28, clay.a);
    dry = mix(dry, sand, (1. - clay.b) * .35 * (1. - clay.a));
    vec3 stone = mix(vec3(.12, .088, .062), vec3(.33, .25, .18), rock.b) * mix(1., .5, rock.a);
    float bare = max(steep, 0.);
    vec3 earth = mix(mix(sand, dry, crackedLand), stone, bare);
    earth *= mix(.72, 1.24, m1) * mix(.86, 1.1, m3);
    diffuseColor.rgb = earth;
    vec4 relief = mix(mix(soil, clay, crackedLand), rock, bare);
    float keep = 1. - smoothstep(25., 130., far) * .8;
    gSlope = vec3((relief.rg * 2. - 1.) * mix(1.15, 1.5, bare) * keep, 0.);
    gRough = mix(.97, .86, max(soil.a * (1. - crackedLand), bare * .6));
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
export const GROUND_KEY = 'ground-detail-v1'
