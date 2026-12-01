import type { Vec3 } from './geometry'

/**
 * D-122: what a robot weighed when it chose its next job, for the B02 sequence to draw. The systems report each
 * decision here; with no listener (the game) nothing is built. `score` is the robot's own ranking value (higher wins),
 * or null where the point was not eligible. `level` is the reference height the Leveler compared the point against.
 */
export type SurveyJob = 'ore' | 'fill' | 'flatten' | 'plant' | 'antenna'
export interface SurveyCandidate { point: Vec3; score: number | null; level?: number; prepared?: boolean }
export interface SurveyTrace { robot: string; job: SurveyJob; candidates: SurveyCandidate[]; chosen: Vec3 | null }

let listener: ((trace: SurveyTrace) => void) | null = null

/** Starts (or, with null, stops) collecting decisions. */
export function listenSurveys(next: ((trace: SurveyTrace) => void) | null) { listener = next }
export const tracingSurveys = () => listener !== null
export function reportSurvey(trace: SurveyTrace) { listener?.(trace) }
