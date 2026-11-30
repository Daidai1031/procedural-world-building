import { tuning } from '../../src/config/tuning'
import { residentSpecies, type ResidentKind } from '../../src/content/residents'

// Old ecology scenarios explicitly opt in to the retired residents as well.
Object.assign(tuning.residents, { activeKinds: (Object.keys(residentSpecies) as ResidentKind[]).filter(kind => kind !== 'facet') })
