import {
  BackSide, CapsuleGeometry, Color, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial, PMREMGenerator, Scene,
  ShaderMaterial, SphereGeometry, Vector3, type BufferGeometry, type Material, type Object3D, type Texture, type WebGLRenderer,
} from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { palette } from '../../config/palette'

// D-090: the clay look and the shared body of the five material residents, ported from docs/boards/creatures-clay.html
// (its clay style only: DETAIL.clay, paint(), finish(), pebble(), makeEye(), makeLegs()). Numbers, shader and colours
// are the HTML's. Models are in the HTML's units, which are the game's model units: the origin is on the ground under
// the body and the eyes face +Z.

const { clay } = palette.resident

// ─── helpers, as in the HTML ───
export function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
export function hash3(x: number, y: number, z: number) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
export function vnoise(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf)
  const l = (a: number, b: number, t: number) => a + (b - a) * t, c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz)
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1
}
export const UP = new Vector3(0, 1, 0)
export const ease = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** The HTML's shade(): the colour scaled by k (in linear light, as three.js holds colours). */
export const shade = (hex: string, k: number) => '#' + new Color(hex).multiplyScalar(k).getHexString()

// ─── the clay style: how much geometry a shape gets ───
export const DETAIL = { ico: 4, seg: 32, rough: 0.05 } as const
export const seg = (n = 1) => Math.max(5, Math.round(DETAIL.seg * n))

// ─── material ───
/** body: matte clay. metal, ice and glossy only change roughness and metalness, as in the HTML. */
export type ClayFinish = 'body' | 'metal' | 'ice' | 'glossy'

// Thumbprints and small dents, as a bump on the normal: rings around seeded centers, plus slow lumps.
function clayShader(s: { vertexShader: string; fragmentShader: string }) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vClay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvClay = position;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vClay;
        float ch(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 q = vClay * 3.2; vec3 cell = floor(q); vec3 lc = fract(q) - 0.5 - (vec3(ch(cell), ch(cell + 1.7), ch(cell + 3.1)) - 0.5) * 0.4;
        float d = length(lc);
        float hgt = sin(d * 120.0) * smoothstep(0.42, 0.12, d) * step(0.55, ch(cell + 9.0)) * 0.0011
                  + (sin(vClay.x * 23.0 + sin(vClay.y * 17.0)) + sin(vClay.z * 19.0 + vClay.y * 11.0)) * 0.0016;
        vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
        float dhx = dFdx(hgt), dhy = dFdy(hgt);
        vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
        float det = dot(dpx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dhx * r1 + dhy * r2));`)
}

/** The HTML's scene.environmentIntensity. The game has no scene environment, so each clay material carries it. */
export const CLAY_ENV_INTENSITY = 0.5

/** One clay material. ResidentKit caches these by colour and finish, as the HTML's matCache does. */
export function createClayMaterial(color: string, kind: ClayFinish = 'body', environment: Texture | null = null) {
  const metal = kind === 'metal', ice = kind === 'ice'
  const m = new MeshStandardMaterial({ color, roughness: metal ? 0.42 : ice ? 0.3 : 0.62, metalness: metal ? 0.18 : 0 })
  if (environment) { m.envMap = environment; m.envMapIntensity = CLAY_ENV_INTENSITY }
  m.onBeforeCompile = clayShader
  return m
}

// The HTML's studio environment: a sphere shading from dark below to paper above, prefiltered once per renderer.
const environments = new WeakMap<WebGLRenderer, Texture>()
export function clayEnvironment(renderer: WebGLRenderer) {
  let texture = environments.get(renderer)
  if (texture) return texture
  const env = new Scene()
  const sphere = new Mesh(new SphereGeometry(5, 32, 16), new ShaderMaterial({ side: BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; gl_FragColor = vec4(mix(vec3(0.114,0.125,0.149), vec3(0.953,0.945,0.922), smoothstep(-0.35, 0.45, h)), 1.); }' }))
  env.add(sphere)
  const generator = new PMREMGenerator(renderer)
  texture = generator.fromScene(env, 0.02).texture
  generator.dispose()
  sphere.geometry.dispose()
  ;(sphere.material as Material).dispose()
  environments.set(renderer, texture)
  return texture
}

// ─── shapes ───
/** Clay shapes end with smooth normals and small lumps pushed along them. */
export function finish(geo: BufferGeometry, { lumps = 0.006 } = {}) {
  geo.deleteAttribute('uv')
  geo = mergeVertices(geo, 1e-4)
  geo.computeVertexNormals()
  const p = geo.attributes.position, n = geo.attributes.normal, v = new Vector3(), nn = new Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); nn.fromBufferAttribute(n, i); v.addScaledVector(nn, vnoise(v.x * 6, v.y * 6, v.z * 6) * lumps); p.setXYZ(i, v.x, v.y, v.z) }
  geo.computeVertexNormals()
  return geo
}

/** A rounded stone, flattened underneath: the body every resident is built around. */
export function pebble(r: number, sx: number, sy: number, sz: number, seed: number) {
  const rnd = mulberry(seed)
  const geo = mergeVertices(new IcosahedronGeometry(r, DETAIL.ico).deleteAttribute('normal').deleteAttribute('uv'))
  const p = geo.attributes.position, v = new Vector3(), o = rnd() * 10
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 1 + vnoise(v.x * 3 + o, v.y * 3, v.z * 3) * DETAIL.rough * 2.2
    v.multiplyScalar(k)
    v.y = v.y < -r * 0.55 ? -r * 0.55 + (v.y + r * 0.55) * 0.3 : v.y
    p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz)
  }
  geo.computeVertexNormals()
  return finish(geo, { lumps: 0.012 })
}

// ─── the shared body grammar ───
// Every resident: two short legs, a body on top, and the same eyes (white ball, ink pupil). Only the shell and the
// hiding gesture change with the material.
export type Paint = (color: string, kind?: ClayFinish) => Material

export function mesh(geo: BufferGeometry, material: Material, parent: Object3D) {
  const m = new Mesh(geo, material)
  m.castShadow = true; m.receiveShadow = true
  parent.add(m)
  return m
}

export interface ClayEye { g: Group; lid: Group; pupil: Group; r: number }
export function makeEye(paint: Paint, parent: Object3D, r: number, x: number, y: number, z: number, iris?: string): ClayEye {
  const g = new Group(); g.position.set(x, y, z); parent.add(g)
  const lid = new Group(); g.add(lid)
  mesh(finish(new SphereGeometry(r, seg(1.2), seg(0.8))).scale(1, 1, 0.6), paint(clay.eyeWhite, 'glossy'), lid)
  const pupil = new Group(); pupil.position.z = r * 0.42; lid.add(pupil)
  if (iris) mesh(finish(new SphereGeometry(r * 0.62, seg(1), seg(0.7))).scale(1, 1, 0.35), paint(iris, 'glossy'), pupil)
  mesh(finish(new SphereGeometry(r * (iris ? 0.32 : 0.5), seg(1), seg(0.7))).scale(1, 1, 0.45).translate(0, 0, iris ? r * 0.12 : 0.02), paint(clay.eyeInk, 'glossy'), pupil)
  // A small catch-light, the same in every eye of the family.
  mesh(finish(new SphereGeometry(r * 0.17, seg(0.7), seg(0.5))).translate(-r * 0.18, r * 0.2, iris ? r * 0.2 : r * 0.26), paint(clay.glint, 'glossy'), pupil)
  return { g, lid, pupil, r }
}

export function makeLegs(paint: Paint, parent: Object3D, color: string, spread = 0.17, len = 0.2) {
  return [-1, 1].map(s => {
    const pivot = new Group(); pivot.position.set(s * spread, len + 0.02, 0); parent.add(pivot)
    mesh(finish(new CapsuleGeometry(0.065, len * 0.75, 3, seg(0.9))).translate(0, -len * 0.5, 0), paint(color), pivot)
    mesh(finish(new SphereGeometry(0.085, seg(0.9), seg(0.6))).scale(1.1, 0.6, 1.35).translate(0, -len + 0.01, 0.03), paint(color), pivot)
    return pivot
  })
}
