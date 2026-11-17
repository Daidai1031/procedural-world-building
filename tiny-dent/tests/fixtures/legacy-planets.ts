import { tuning } from '../../src/config/tuning'
import { residentSpecies, type ResidentKind } from '../../src/content/residents'

// Exercise the retained water mechanics explicitly; water worlds no longer spawn in the app.
Object.assign(tuning.water, { chance: 0.4 })
// Old ecology scenarios explicitly opt in to the retired residents as well.
Object.assign(tuning.residents, { activeKinds: (Object.keys(residentSpecies) as ResidentKind[]).filter(kind => kind !== 'facet') })
