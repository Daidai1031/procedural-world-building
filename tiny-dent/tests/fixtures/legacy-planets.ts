import { tuning } from '../../src/config/tuning'

// Exercise the retained water mechanics explicitly; water worlds no longer spawn in the app.
Object.assign(tuning.water, { chance: 0.4 })
