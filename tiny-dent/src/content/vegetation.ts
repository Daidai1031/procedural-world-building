import type { SurfaceKind } from './surfaces'

// D-087: what grows on each planet material, one row per plant. The shapes come from docs/boards/vegetation-preview.html,
// where each one is built at planet radius 1; `size` is the preview's per-plant enlargement and the game multiplies it
// by `tuning.structures.plantScale`. Which of a material's three a plant becomes is drawn from the planet seed and the
// plant's id (systems/structures.ts, plantKind).

export type VegetationKind =
  | 'tree' | 'shrub' | 'flower'
  | 'tincap' | 'coil' | 'spark'
  | 'brick' | 'straw' | 'cap'
  | 'edelweiss' | 'puff' | 'felt'
  | 'fern' | 'penitente' | 'prism'

export interface VegetationProfile {
  name: string
  /** The preview's enlargement of the template, before `tuning.structures.plantScale`. */
  size: number
  /** How far the top of the plant leans as it sways in the wind, in radians. 0 stands still. */
  sway: number
  /** True: turned about its normal so it leans toward the sun, as real penitentes do. */
  sunward?: boolean
}

export const vegetation = {
  tree: { name: 'Canopy Tree', size: 1.7, sway: 0.03 },
  shrub: { name: 'Shrub', size: 1.9, sway: 0.03 },
  flower: { name: 'Wildflowers', size: 1.9, sway: 0.05 },
  tincap: { name: 'Tin Cap', size: 2.1, sway: 0 },
  coil: { name: 'Coil Grass', size: 2.1, sway: 0.06 },
  spark: { name: 'Spark Tree', size: 2.1, sway: 0.015 },
  brick: { name: 'Brick Tree', size: 2.6, sway: 0 },
  straw: { name: 'Straw Reeds', size: 2.1, sway: 0.04 },
  cap: { name: 'Cap Bloom', size: 2.1, sway: 0.04 },
  edelweiss: { name: 'Edelweiss', size: 2.1, sway: 0.04 },
  puff: { name: 'Puff Ball', size: 2.1, sway: 0.05 },
  felt: { name: 'Felt Bush', size: 2.1, sway: 0 },
  fern: { name: 'Frost Fern', size: 1.45, sway: 0.015 },
  penitente: { name: 'Penitentes', size: 3, sway: 0, sunward: true },
  prism: { name: 'Prism Bloom', size: 1.9, sway: 0 },
} as const satisfies Record<VegetationKind, VegetationProfile>

export const vegetationKinds = Object.keys(vegetation) as VegetationKind[]

/** The three plants of each material, mixed on one planet. */
export const surfaceVegetation: Record<SurfaceKind, readonly VegetationKind[]> = {
  rock: ['tree', 'shrub', 'flower'],
  metal: ['tincap', 'coil', 'spark'],
  plastic: ['brick', 'straw', 'cap'],
  fur: ['edelweiss', 'puff', 'felt'],
  ice: ['fern', 'penitente', 'prism'],
}

/** Growth (0..1) shown at each plant stage. Branching plants show one more fork per step. */
export const stageGrowth = [0.3, 0.62, 1] as const
