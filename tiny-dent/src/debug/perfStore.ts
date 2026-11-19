import { create } from 'zustand'

// Shared by the performance panel (PerfPanel.tsx) and the material test (perfSuite.ts). It lives outside any component
// because travelling to another planet remounts the whole app, and a test has to survive that.

// A frame that took longer than this is logged as a hitch, with how much of it was spent submitting the render.
export const hitchMs = 50
export type Hitch = { at: number; frameMs: number; renderMs: number }
export type Sample = { fps: number; frameMs: number; worstMs: number; renderMs: number; calls: number; triangles: number; geometries: number; textures: number; pixels: string }
export type Switches = { scale: number | null; shadows: boolean; particles: boolean }

export const usePerf = create<{
  sample: Sample | null; hitches: Hitch[]; switches: Switches; open: boolean
  setOpen: (open: boolean) => void; setSample: (sample: Sample) => void; addHitch: (hitch: Hitch) => void; clearHitches: () => void; set: (patch: Partial<Switches>) => void
}>(set => ({
  sample: null,
  hitches: [],
  switches: { scale: null, shadows: true, particles: true },
  // Collapsed to a small chip until asked for, so the panel never covers the game's own controls.
  open: false,
  setOpen: open => set({ open }),
  setSample: sample => set({ sample }),
  // Newest first. The panel shows a few; the material test reads them all, so keep plenty.
  addHitch: hitch => set(state => ({ hitches: [hitch, ...state.hitches].slice(0, 80) })),
  clearHitches: () => set({ hitches: [] }),
  set: patch => set(state => ({ switches: { ...state.switches, ...patch } })),
}))
