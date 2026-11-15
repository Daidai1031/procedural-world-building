import { palette } from '../config/palette'

export type Expression = 'calm' | 'happy' | 'curious' | 'sleepy'
export type Badge = 'rose' | 'star' | 'ship' | 'rock'
export interface Appearance {
  skin: string; cape: string; cuffs: string; boots: string; shovel: string
  expression: Expression; badge: Badge
}
export const defaultAppearance: Appearance = {
  skin: palette.drifter.ivory, cape: palette.drifter.cape, cuffs: palette.drifter.cuff,
  boots: palette.drifter.boot, shovel: palette.drifter.boot, expression: 'calm', badge: 'rose',
}
