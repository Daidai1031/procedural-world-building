import type { SurfaceKind } from '../../content/surfaces'

/** UI restyle 2.2: each planet's stamp colour, for places that colour one planet among several (system view tags,
 *  identity card, rail lines). The same values as the [data-surface] rules in style.css. */
export const stampColor: Record<SurfaceKind, string> = { rock: '#857f74', metal: '#5f6a75', plastic: '#c4200e', fur: '#d8ad6e', ice: '#4d94b8' }
