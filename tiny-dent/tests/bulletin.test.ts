import assert from 'node:assert/strict'
import { test } from 'node:test'
import { takeBulletin, type BulletinMemory, type BulletinResident, type BulletinView } from '../src/systems/bulletin'

const nameOf = (seed: string) => seed === 'home' ? 'Home site' : seed

function view(over: Partial<BulletinView> = {}): BulletinView {
  return {
    seed: 'home', planetName: 'Home site', nameOf,
    pits: [], plants: 0, capital: 0, residents: [], planets: [{ seed: 'home', name: 'Home site' }],
    ...over,
  }
}

function resident(over: Partial<BulletinResident> = {}): BulletinResident {
  return {
    id: 'resident-0', creatureId: 'home#resident-0', species: 'facet', origin: 'home',
    life: 'native', comfort: 0.8, ...over,
  }
}

function opened() {
  return takeBulletin(null, view())
}

test('the first sample only says the board is listening', () => {
  const taken = takeBulletin(null, view({
    pits: [{ digs: 4 }], plants: 6, capital: 400,
    residents: [resident()], planets: [{ seed: 'home', name: 'Home site' }, { seed: 'far', name: 'KX-far' }],
  }))
  assert.deepEqual(taken.lines, ['Home site. The board is listening.'])
  assert.equal(taken.memory.holes, 1)
  assert.equal(taken.memory.plants, 6)
  assert.equal(taken.memory.capitalMark, 250)
  assert.ok(taken.memory.seenPlanets.includes('far'))
})

test('a new hole is announced, and a deeper cut of the same hole is not a new hole', () => {
  let memory: BulletinMemory = opened().memory
  const dug = takeBulletin(memory, view({ pits: [{ digs: 1 }] }))
  assert.deepEqual(dug.lines, ['1 new hole in the ground.'])
  memory = dug.memory
  const deeper = takeBulletin(memory, view({ pits: [{ digs: 3 }] }))
  assert.deepEqual(deeper.lines, ['The ground was cut 2 more times.'])
})

test('a comfort drop is said once, until the resident recovers', () => {
  let memory = takeBulletin(null, view({ residents: [resident({ comfort: 0.8 })] })).memory
  const sad = takeBulletin(memory, view({ residents: [resident({ comfort: 0.2 })] }))
  assert.deepEqual(sad.lines, ['Facet Pebble No. 1 has grown very unhappy.'])
  const still = takeBulletin(sad.memory, view({ residents: [resident({ comfort: 0.1, life: 'homesick' })] }))
  assert.deepEqual(still.lines, [])
  const recovered = takeBulletin(still.memory, view({ residents: [resident({ comfort: 0.9 })] }))
  assert.deepEqual(recovered.lines, [])
  const again = takeBulletin(recovered.memory, view({ residents: [resident({ comfort: 0.2 })] }))
  assert.deepEqual(again.lines, ['Facet Pebble No. 1 has grown very unhappy.'])
})

test('a newly listed world is named once', () => {
  let memory = opened().memory
  const found = takeBulletin(memory, view({ planets: [{ seed: 'home', name: 'Home site' }, { seed: 'far', name: 'KX-441' }] }))
  assert.deepEqual(found.lines, ['A new world answered: KX-441.'])
  const quiet = takeBulletin(found.memory, view({ planets: [{ seed: 'home', name: 'Home site' }, { seed: 'far', name: 'KX-441' }] }))
  assert.deepEqual(quiet.lines, [])
})

test('a visitor is announced on arrival, and settling is announced only after that', () => {
  let memory = opened().memory
  const arrived = takeBulletin(memory, view({ residents: [resident({
    id: 'home/signal-1#facet', creatureId: 'home/signal-1#facet', species: 'moss', origin: 'home/signal-1', life: 'exploring',
  })] }))
  assert.deepEqual(arrived.lines, ['A visitor from home/signal-1, a Fluff, has arrived.'])
  const settled = takeBulletin(arrived.memory, view({ residents: [resident({
    id: 'home/signal-1#facet', creatureId: 'home/signal-1#facet', species: 'moss', origin: 'home/signal-1', life: 'established',
  })] }))
  assert.deepEqual(settled.lines, ['Fluff from home/signal-1 has settled.'])
})

test('funds are spoken at the highest mark just passed, and not again', () => {
  let memory = opened().memory
  const first = takeBulletin(memory, view({ capital: 80 }))
  assert.deepEqual(first.lines, ['Funds reached ₡50.'])
  const next = takeBulletin(first.memory, view({ capital: 140 }))
  assert.deepEqual(next.lines, ['Funds reached ₡100.'])
  const held = takeBulletin(next.memory, view({ capital: 180 }))
  assert.deepEqual(held.lines, [])
})

test('plant totals are announced only at the sparse milestones', () => {
  let memory = opened().memory
  const announced: number[] = []
  for (let plants = 1; plants <= 200; plants++) {
    const next = takeBulletin(memory, view({ plants }))
    if (next.lines.length) {
      assert.deepEqual(next.lines, [plants === 1 ? '1 plant is growing.' : `${plants} plants are growing.`])
      announced.push(plants)
    }
    memory = next.memory
  }
  assert.deepEqual(announced, [1, 2, 4, 6, 12, 24, 48, 96, 192])
})

test('a batch crossing multiple plant milestones announces the actual total once', () => {
  const grown = takeBulletin(opened().memory, view({ plants: 13 }))
  assert.deepEqual(grown.lines, ['13 plants are growing.'])
  assert.deepEqual(takeBulletin(grown.memory, view({ plants: 23 })).lines, [])
  assert.deepEqual(takeBulletin(grown.memory, view({ plants: 25 })).lines, ['25 plants are growing.'])
})

test('plant losses and regrowth do not repeat milestones already passed', () => {
  const initial = takeBulletin(null, view({ plants: 24 })).memory
  const lost = takeBulletin(initial, view({ plants: 1 }))
  assert.deepEqual(lost.lines, [])
  const regrown = takeBulletin(lost.memory, view({ plants: 24 }))
  assert.deepEqual(regrown.lines, [])
  assert.deepEqual(takeBulletin(regrown.memory, view({ plants: 48 })).lines, ['48 plants are growing.'])
})

test('changing planets does not report the ground that was already there', () => {
  let memory = takeBulletin(null, view({ pits: [{ digs: 2 }], plants: 4 })).memory
  const moved = takeBulletin(memory, view({
    seed: 'far', planetName: 'KX-441', pits: [{ digs: 9 }, { digs: 1 }], plants: 12,
    planets: [{ seed: 'home', name: 'Home site' }, { seed: 'far', name: 'KX-441' }],
  }))
  assert.deepEqual(moved.lines, ['Now at KX-441.'])
  const quiet = takeBulletin(moved.memory, view({
    seed: 'far', planetName: 'KX-441', pits: [{ digs: 9 }, { digs: 1 }], plants: 12,
    planets: [{ seed: 'home', name: 'Home site' }, { seed: 'far', name: 'KX-441' }],
  }))
  assert.deepEqual(quiet.lines, [])
})

test('low funds are said once, and again only after they recover', () => {
  const first = takeBulletin(null, view({ capital: 0 }))
  assert.deepEqual(first.lines, [
    'Home site. The board is listening.',
    'Funds are low, at ₡0. The run ends at −₡50.',
  ])
  const lower = takeBulletin(first.memory, view({ capital: -10 }))
  assert.deepEqual(lower.lines, [])
  const recovered = takeBulletin(lower.memory, view({ capital: 20 }))
  assert.deepEqual(recovered.lines, [])
  const again = takeBulletin(recovered.memory, view({ capital: -4 }))
  assert.deepEqual(again.lines, ['Funds are low, at −₡4. The run ends at −₡50.'])
})

test('a travel refusal is announced once until its reason changes', () => {
  const initial = opened().memory
  const blocked = takeBulletin(initial, view({ travelNote: 'There is nowhere better.' }))
  assert.ok(blocked.lines.includes('There is nowhere better.'))
  const repeated = takeBulletin(blocked.memory, view({ travelNote: 'There is nowhere better.' }))
  assert.equal(repeated.lines.length, 0)
  const booked = takeBulletin(repeated.memory, view({ travelNote: 'A resident booked a trip.' }))
  assert.ok(booked.lines.includes('A resident booked a trip.'))
})


test('each unhappy notice carries its own creature identity, even with identical visitor names', () => {
  const visitors = [resident({ id: 'visitor-a', creatureId: 'a', origin: 'far' }), resident({ id: 'visitor-b', creatureId: 'b', origin: 'far' })]
  const initial = takeBulletin(null, view({ residents: visitors }))
  const sad = takeBulletin(initial.memory, view({ residents: visitors.map(person => ({ ...person, comfort: 0.1 })) }))
  assert.equal(sad.lines.length, 2)
  assert.deepEqual(sad.alerts.map(alert => alert.creatureId), ['a', 'b'])
  assert.deepEqual(sad.alerts.map(alert => alert.text), sad.lines)
})
