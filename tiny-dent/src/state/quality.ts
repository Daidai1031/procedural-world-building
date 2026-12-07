import { create } from 'zustand'

export type QualityLevel = 'high' | 'medium' | 'low'
export type QualityMode = 'auto' | QualityLevel
export const qualityModes: QualityMode[] = ['auto', 'high', 'medium', 'low']

// What each level changes. These numbers are predictions from reading the code, not measurements: tune them with the
// performance log (docs/data/perf-log.xlsx) before treating them as settled.
//  - pixelScale: share of the device's pixels the main canvas draws (the device ratio is capped at 1.5 first). A share
//    rather than a fixed ratio, so that the levels differ on a 1x screen too.
//  - lodFullDetail / lodBand: terrain is drawn at full detail closer than lodFullDetail world units to the camera, then
//    steps down every lodBand. lodBand must stay above about 2.15 (see lodChunks.js) so neighbouring columns never
//    differ by more than one level.
//  - frameBudgetMs: the most a frame may spend rebuilding terrain (dug edits and level-of-detail together).
//  - shadows: the opening and the outfit editor cast soft shadows; the game itself does not.
export interface QualityProfile { pixelScale: number; lodFullDetail: number; lodBand: number; frameBudgetMs: number; shadows: boolean }
export const qualityProfile: Record<QualityLevel, QualityProfile> = {
  high: { pixelScale: 1, lodFullDetail: 7, lodBand: 2.5, frameBudgetMs: 6, shadows: true },
  medium: { pixelScale: 0.75, lodFullDetail: 5.5, lodBand: 2.5, frameBudgetMs: 5, shadows: true },
  low: { pixelScale: 0.55, lodFullDetail: 4.5, lodBand: 2.5, frameBudgetMs: 4, shadows: false },
}

const deviceRatio = Math.min(Math.max(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 1), 1.5)
// A pair [n, n] pins the ratio: the canvas takes exactly this many pixels per CSS pixel.
export const qualityDpr: Record<QualityLevel, [number, number]> = {
  high: [deviceRatio * qualityProfile.high.pixelScale, deviceRatio * qualityProfile.high.pixelScale],
  medium: [deviceRatio * qualityProfile.medium.pixelScale, deviceRatio * qualityProfile.medium.pixelScale],
  low: [deviceRatio * qualityProfile.low.pixelScale, deviceRatio * qualityProfile.low.pixelScale],
}

// Auto starts High on a machine that looks capable and Medium on one that looks modest. The governor then steps down if
// the frame rate says the guess was wrong. Both fields are missing in some browsers, which count as capable.
export function autoStartLevel(cores = typeof navigator === 'undefined' ? 8 : navigator.hardwareConcurrency,
  memoryGb = typeof navigator === 'undefined' ? 8 : (navigator as Navigator & { deviceMemory?: number }).deviceMemory): QualityLevel {
  if ((cores && cores <= 4) || (memoryGb && memoryGb <= 4)) return 'medium'
  return 'high'
}

const key = 'tiny-dent:quality'
const stored = (() => {
  try { const value = localStorage.getItem(key); return qualityModes.includes(value as QualityMode) ? value as QualityMode : 'auto' } catch { return 'auto' as const }
})()

interface Quality { mode: QualityMode; level: QualityLevel; setMode: (mode: QualityMode) => void; setLevel: (level: QualityLevel) => void }

// In Auto the level starts from autoStartLevel and only steps down when the frame rate stays low; a manual mode fixes it.
export const useQuality = create<Quality>()(set => ({
  mode: stored, level: stored === 'auto' ? autoStartLevel() : stored,
  setMode: mode => {
    try { localStorage.setItem(key, mode) } catch { /* the choice just is not kept */ }
    set(mode === 'auto' ? { mode, level: autoStartLevel() } : { mode, level: mode })
  },
  setLevel: level => set({ level }),
}))
