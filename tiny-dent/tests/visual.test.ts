import assert from 'node:assert/strict'
import test from 'node:test'
import { Color, Mesh, MeshStandardMaterial, MeshPhysicalMaterial, ShaderChunk, ShaderLib, type Object3D } from 'three'
import { palette } from '../src/config/palette'
import { resourceColors } from '../src/config/resourceColors'
import { tuning } from '../src/config/tuning'
import { buildAtmospherePoints, createSurfaceRadius } from '../src/render/atmosphere'
import { createRobot, type RobotRole } from '../src/render/models/robots'
import { createResidentKit, createResidentModel } from '../src/render/models/residents'
import { residentSpecies, type ResidentKind } from '../src/content/residents'
import { isClayKind } from '../src/content/residentGuide'
import { antennaColors, antennaGeometries, crystalClusterGeometry } from '../src/render/models/surfaceModels'
import { paintedGeometries, triangleCount, vegetationFinishes, vegetationGeometries } from '../src/render/models/vegetation'
import { stageGrowth, surfaceVegetation, vegetation, vegetationKinds } from '../src/content/vegetation'
import { plantKind } from '../src/systems/structures'
import { planetConfig } from '../src/world/planet'
import { createTerrainMaterial, showWorkArea } from '../src/render/terrainMaterial'
import { surfaces, surfaceKinds } from '../src/content/surfaces'

// Every hex string anywhere in the palette, as normalized three.js colors.
function paletteColors() {
  const found = new Set<string>()
  const visit = (value: unknown) => {
    if (typeof value === 'string' && value.startsWith('#')) found.add(new Color(value).getHexString())
    else if (value && typeof value === 'object') Object.values(value).forEach(visit)
  }
  visit(palette)
  return found
}

function meshColors(object: Object3D) {
  const colors: string[] = []
  object.traverse((child) => {
    if (!(child instanceof Mesh)) return
    const material = child.material as MeshStandardMaterial
    colors.push(material.color.getHexString())
    if (material.emissive && material.emissiveIntensity > 0 && material.emissive.getHex() !== 0) colors.push(material.emissive.getHexString())
  })
  return colors
}

// D-027: the palette is the single source; resource colors keep their existing values.
test('palette reuses the resource colors and the agreed atmosphere color', () => {
  assert.equal(palette.resource, resourceColors)
  assert.equal(palette.atmosphere, '#9fadb5')
  assert.equal(tuning.visual.atmosphere.strength, 0.23)
})

test('every robot and surface model is colored only from the palette', () => {
  const allowed = paletteColors()
  const check = (name: string, color: string) =>
    assert.ok(allowed.has(new Color(color).getHexString()), `${name} uses ${color}, which is not in the palette`)
  for (const role of ['miner', 'gardener', 'rigger', 'builder'] as RobotRole[]) {
    for (const color of meshColors(createRobot[role]().object)) check(role, `#${color}`)
  }
  for (const kind of vegetationKinds) for (const growth of stageGrowth) {
    for (const { color } of vegetationGeometries(kind, '1380', growth)) check(kind, color)
  }
  for (const [finish, look] of Object.entries(vegetationFinishes)) {
    for (const color of [look.emissive, look.sheenColor]) if (color) check(`${finish} finish`, color)
  }
  Object.values(antennaColors).forEach((color) => check('antenna', color))
})

test('robots keep their agreed silhouettes cheap to draw and their lights follow state', () => {
  for (const role of ['miner', 'gardener', 'rigger', 'builder'] as RobotRole[]) {
    const robot = createRobot[role]()
    let meshes = 0
    robot.object.traverse((child) => { if (child instanceof Mesh) meshes += 1 })
    assert.ok(meshes <= 10, `${role} draws ${meshes} meshes`)
    robot.setState('blocked')
    robot.update(1)
    const lamp = robot.object.children
      .flatMap((child) => child instanceof Mesh ? [child.material as MeshStandardMaterial] : [])
      .find((material) => material.emissive.getHex() !== 0)
    assert.equal(lamp?.color.getHexString(), new Color(palette.state.blocked).getHexString())
    robot.dispose()
  }
})

// D-059: every species from docs/boards/ares-9-residents.html builds from a seed, stays cheap and can be placed by its eyes.
test('every resident species builds a seeded body with eyes below its top', () => {
  const kit = createResidentKit()
  for (const kind of Object.keys(residentSpecies) as ResidentKind[]) {
    const model = createResidentModel(kind, 1380, kit)
    const again = createResidentModel(kind, 1380, kit)
    const other = createResidentModel(kind, 7, kit)
    let meshes = 0
    model.object.traverse((child) => { if (child instanceof Mesh) meshes += 1 })
    // D-093: the clay residents are built as docs/boards/creatures-clay.html builds them; the Frizzy Ball alone draws 55.
    assert.ok(meshes <= (isClayKind(kind) ? 60 : 40), `${kind} draws ${meshes} meshes`)
    assert.ok(model.top > (kind === 'sentinel' ? 0.2 : 0.3) && model.top < 1.6, `${kind} top ${model.top}`)
    assert.ok(model.eyeLine > 0, `${kind} has eyes above its origin`)
    assert.equal(model.stalkPeek, kind === 'periscope')
    // D-095: the clay residents' hiding gestures (screwed in, collapsed, mist) leave the hidden top below the eye line.
    if (!model.stalkPeek && !isClayKind(kind)) assert.ok(model.eyeLine < model.top, `${kind} eyes sit inside its outline`)
    assert.equal(again.top, model.top, `${kind} is deterministic`)
    assert.notEqual(other.top, model.top, `${kind} varies with its seed`)
    model.update({ tuck: 0, shut: 0, peek: 0, shake: 0, walk: 1 }, 2, 0.05, 1)
    model.update({ tuck: 1, shut: 1, peek: 0, shake: 1, walk: 0 }, 3, 0.05, 1)
    for (const each of [model, again, other]) each.dispose()
  }
  kit.dispose()
})

// D-087: every plant grows visibly at each stage, stays within a budget a planet of 400 can afford, and is seeded.
test('every material plant grows stage by stage, stays cheap and is deterministic', () => {
  for (const kind of vegetationKinds) {
    const triangles = stageGrowth.map((growth) => triangleCount(vegetationGeometries(kind, 'seed', growth)))
    assert.ok(triangles[0] > 0 && triangles[0] < triangles[1] && triangles[1] < triangles[2], `${kind} grows: ${triangles}`)
    assert.ok(triangles[2] <= 3000, `${kind} mature draws ${triangles[2]} triangles`)
    assert.equal(triangleCount(vegetationGeometries(kind, 'seed')), triangles[2], `${kind} is deterministic`)
    for (const part of vegetationGeometries(kind, 'seed')) assert.ok(part.geometry.attributes.position.count > 0, kind)
    // The view draws one instanced mesh per finish, so a template stays within a few draw calls.
    assert.ok(paintedGeometries(vegetationGeometries(kind, 'seed')).length <= 3, kind)
  }
  for (const kinds of Object.values(surfaceVegetation)) {
    const mature = kinds.reduce((sum, kind) => sum + triangleCount(vegetationGeometries(kind, 'seed')), 0) / kinds.length
    assert.ok(mature <= 2100, `${kinds} average ${mature} triangles`)
  }
  // Branching plants show one more fork per stage: a seedling tree has no canopy of the final level.
  const leafColors = new Set<string>(palette.vegetation.rock.leaf)
  const leafAt = (growth: number) => triangleCount(vegetationGeometries('tree', 'seed', growth).filter(({ color }) => leafColors.has(color)))
  assert.ok(leafAt(0.3) < leafAt(1) / 4)
})

test('a planet mixes the three plants of its own material, at random but always the same', () => {
  for (const seed of ['1380', 's15/signal-2', 's3/signal-4', 's6/signal-3', 's10/signal-1']) {
    const kinds = surfaceVegetation[planetConfig(seed).surface]
    const count = new Map<string, number>()
    for (let i = 0; i < 300; i += 1) {
      const kind = plantKind(seed, `plant-${i}`)
      assert.equal(plantKind(seed, `plant-${i}`), kind)
      count.set(kind, (count.get(kind) ?? 0) + 1)
    }
    assert.deepEqual([...count.keys()].sort(), [...kinds].sort(), seed)
    for (const n of count.values()) assert.ok(n > 60, `${seed}: ${[...count]}`)
  }
  assert.ok(vegetationKinds.every((kind) => vegetation[kind].size > 0))
})

test('antennas and mineral crystals have geometry', () => {
  for (const geometry of Object.values(antennaGeometries())) assert.ok(geometry.attributes.position.count > 0)
  const crystals = crystalClusterGeometry('mineral-0')
  assert.ok(crystals.boundingSphere && crystals.boundingSphere.radius > 0.05)
})

// D-027 atmosphere C4: seeded, irregular, and always above the initial surface.
test('atmosphere points are seeded and hug the initial terrain', () => {
  const surfaceRadius = createSurfaceRadius('1380')
  const first = buildAtmospherePoints('1380', surfaceRadius)
  const again = buildAtmospherePoints('1380', surfaceRadius)
  assert.deepEqual(first.inner, again.inner)
  const total = (first.inner.length + first.outer.length) / 3
  assert.equal(total, tuning.visual.atmosphere.points)
  for (const positions of [first.inner, first.outer]) {
    for (let i = 0; i < positions.length; i += 3) {
      const length = Math.hypot(positions[i], positions[i + 1], positions[i + 2])
      const direction: [number, number, number] = [positions[i] / length, positions[i + 1] / length, positions[i + 2] / length]
      assert.ok(length >= surfaceRadius(direction) + tuning.visual.atmosphere.lift - 1e-4)
    }
  }
  const other = buildAtmospherePoints('1381')
  assert.notDeepEqual(other.inner.slice(0, 30), first.inner.slice(0, 30))
})

// Guard the shader patch: a three.js update that renames a chunk would silently drop the style.
// SUR-T8: every string a recipe replaces has to exist in the class that recipe uses, or the patch silently does nothing.
test('every surface patches the shader chunks it relies on', () => {
  for (const kind of surfaceKinds) {
    for (const options of [{}, { opaque: true }, ...(kind === 'fur' ? [{ shell: true }] : [])]) {
      const material = createTerrainMaterial([], undefined, kind, options)
      const shader = { uniforms: {}, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader }
      material.onBeforeCompile(shader as never, undefined as never)
      assert.match(shader.vertexShader, /attribute vec3 aEdit/)
      assert.match(shader.fragmentShader, /roughnessFactor = mix\(roughnessFactor, uCutRoughness, terrainCut\)/)
      if ("transmission" in surfaces[kind].look && !('opaque' in options)) assert.match(shader.fragmentShader, /transmission \* \(1\.0 - terrainSolid\)/)
      if ('shell' in options) assert.match(shader.vertexShader, /gl_InstanceID/)
    }
  }
})

test('terrain material patches every shader chunk it relies on', () => {
  const material = createTerrainMaterial([])
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader }
  material.onBeforeCompile(shader as never, undefined as never)
  assert.match(shader.vertexShader, /vTerrainPosition = /)
  assert.match(shader.fragmentShader, /contourPixels\(rings\)/)
  assert.match(shader.fragmentShader, /uAtmoColor, uRim/)
  assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= glowTint/)
  const uniforms = shader.uniforms as Record<string, { value: unknown }>
  showWorkArea({ center: [0, 2, 0], radius: 1.2 })
  assert.equal(uniforms.uAreaOn.value, 1)
  assert.equal(uniforms.uAreaRadius.value, 1.2)
  showWorkArea(null)
  assert.equal(uniforms.uAreaOn.value, 0)
})

// D-069/PAT-03: patches are painted by the terrain shader on the active planet only.
test('patches blend through the terrain shader, and worlds drawn in the system view stay plain', async () => {
  const { setTerrainPatches } = await import('../src/render/terrainMaterial')
  const compile = (options: object, kind: 'rock' | 'metal' = 'metal') => {
    const material = createTerrainMaterial([], undefined, kind, options)
    const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader }
    material.onBeforeCompile(shader as never, undefined as never)
    return shader
  }
  const live = compile({})
  assert.match(live.fragmentShader, /metalnessFactor = mix\(metalnessFactor, patchMetal, patchWeight\)/)
  assert.match(live.fragmentShader, /roughnessFactor = mix\(roughnessFactor, patchRough, patchWeight\)/)
  assert.ok('uPatch' in live.uniforms)
  const plain = compile({ opaque: true })
  assert.ok(!('uPatch' in plain.uniforms))
  assert.doesNotMatch(plain.fragmentShader, /uPatchLow/)
  // A plastic patch on metal hands the shader plastic's tone, roughness and metalness, and clearing removes it.
  setTerrainPatches([{ centre: [0, 0, 2], radius: 0.55, material: 'plastic' }])
  const at = live.uniforms.uPatch.value as { w: number; z: number }[]
  const look = live.uniforms.uPatchLook.value as { x: number; y: number }[]
  assert.equal(at[0].w, 0.55)
  assert.equal(look[0].x, surfaces.plastic.look.roughness)
  assert.equal(look[0].y, surfaces.plastic.look.metalness)
  setTerrainPatches([])
  assert.equal(at[0].w, 0)
})


test('ice refraction fills transparent background samples without replacing scene silhouettes', () => {
  assert.ok(ShaderChunk.transmission_pars_fragment.includes('return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );'), 'the Three.js refraction sampling hook still exists')
  const material = createTerrainMaterial([], undefined, 'ice')
  assert.ok(material instanceof MeshPhysicalMaterial && material.transmission > 0)
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader }
  material.onBeforeCompile(shader as never, undefined as never)
  assert.match(shader.fragmentShader, /skySample.rgb \+= uRefractionSky \* \(1.0 - skySample.a\)/)
  assert.match(shader.fragmentShader, /skySample.a = 1.0/)
  assert.ok(shader.uniforms.uRefractionSky.value instanceof Color)
  assert.match(shader.fragmentShader, /transmission \* \(1.0 - terrainSolid\)/, 'excavation cracks still cloud the ice')
  material.dispose()
  for (const [kind, options] of [['ice', { opaque: true }], ['metal', {}]] as const) {
    const other = createTerrainMaterial([], undefined, kind, options)
    const compiled = { uniforms: {}, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader }
    other.onBeforeCompile(compiled as never, undefined as never)
    assert.doesNotMatch(compiled.fragmentShader, /uRefractionSky/)
    other.dispose()
  }
})
