// D-089: the field guide to the five clay residents, carried over from docs/boards/creatures-clay.html (CREATURES, VARIANTS,
// PALETTES, STARTLE, SIGNATURE). The text there is Chinese; this is its English, sentence for sentence, nothing cut.
// The planet handbook shows it as written. Numbers that drive the game (comfort weights) are copied here too and
// applied in content/species.ts.

import type { ResidentKind } from './residents'
import type { SurfaceKind } from './surfaces'

/** The five active species, whose bodies come from the clay guide. Other keys are retained for legacy scenarios. */
export type ClayKind = Extract<ResidentKind, 'facet' | 'sentinel' | 'cairn' | 'moss' | 'crystal'>
export const clayKinds: readonly ClayKind[] = ['facet', 'sentinel', 'cairn', 'moss', 'crystal']

export interface GuideWeights { fit: number; stable: number; quiet: number; company: number; plants: number; note?: string }
export interface GuideAction { id: string; label: string; tip: string }
export interface GuideVariant { name: string; tip: string }
/** One colour a species can come in. A single colour, or the set one body uses (yarn bands; shell and core). */
export interface GuideColor { color: string | readonly string[]; name: string }

export interface ResidentGuide {
  /** The species' name. */
  en: string
  /** The material it lives on, and the swatch the guide shows next to it. */
  surface: SurfaceKind
  swatch: string
  keywords: string
  move: string
  robot: string
  want: string
  persona: string
  story: string
  up: readonly string[]
  down: readonly string[]
  weights: GuideWeights
  actions: readonly GuideAction[]
  variants: { note: string; list: readonly GuideVariant[]; colorNote: string }
  /** Index 0 is the default look. */
  palette: readonly GuideColor[]
  /** What it does when the whole planet is startled: not everyone hides. */
  startle: string
  /** The action it plays when clicked in the guide. */
  signature: string
}

/** The guide's one line under every species' colours. */
export const sizeNote = 'Size: each one is a random 0.82 to 1.18 times; the older, the bigger.'

export const residentGuide: Record<ClayKind, ResidentGuide> = {
  facet: {
    en: 'Facet Pebble', surface: 'rock', swatch: '#bdbab3',
    keywords: 'Curious, sociable, timid', move: 'Quick little steps', robot: 'Hides in the nearest empty hole', want: 'A hole under a tree, and neighbours',
    persona: 'The warm-hearted gossip of the neighbourhood. Its curiosity is a size bigger than its courage: it wants a close look at anything new, but the moment something actually stirs, it is the first to hide.',
    story: 'The first residents of Ares-9. A Facet Pebble always believed it was an ordinary stone, until one day it noticed that stones do not blink. Ever since, they care a great deal about whether anyone can see them: they love dropping in on each other, love basking in the sun in a huddle, and leave the shiny bits of slag they find at a neighbour\'s doorway as a gift. The company registered this planet as "nothing here". The pebbles do not know.',
    up: [
      '2 to 4 companions nearby to huddle and chat with',
      'Its own hole under a Canopy Tree: shade, and a view',
      'Something new nearby: a plant that has just sprouted, a robot that has just parked (watched from a distance)',
      'Slag left at its doorway by a neighbour',
    ],
    down: [
      'No companion nearby at all: lonely, it starts going hole to hole looking for company',
      'A robot working nearby: scared, it hides in the nearest empty hole and does not dare come out until long after the robot has gone',
      'Having to walk a long way to find a new hole: tired, slower to go out next time, it sits at its doorway and stares',
      'Its own hole dug away: the worst blow of all; it lingers on the spot for a long time',
    ],
    weights: { fit: 0.5, stable: 0.1, quiet: 0.15, company: 0.15, plants: 0.1 },
    actions: [
      { id: 'happy', label: 'Happy', tip: 'Three little hops on the spot, eyes narrowed into crescents' },
      { id: 'hide', label: 'Scared', tip: 'Legs tucked, eyes shut: back to being a stone' },
      { id: 'lonely', label: 'Lonely', tip: 'Looks left and right for a companion' },
      { id: 'tired', label: 'Tired', tip: 'Plops down, eyelids drooping' },
    ],
    variants: {
      note: 'The hairstyle is the number of leaves on its head; fewer leaves means younger.',
      list: [
        { name: 'Single Cowlick', tip: 'One leaf on top of its head, sticking straight up. The most common; usually a pebble that has just come of age and wants a close look at everything.' },
        { name: 'Twin-Leaf Pigtails', tip: 'Two leaves parted to either side, like a pair of pigtails. The ones that love dropping in on neighbours mostly wear this style.' },
        { name: 'Clover', tip: 'Three small leaves in a ring; the pebbles call this the "lucky hairstyle". When neighbours hand out slag, its doorway always comes first.' },
      ],
      colorNote: 'Its colour follows the rock layer it was born in',
    },
    palette: [
      { color: '#a59aac', name: 'Grey Violet' }, { color: '#d9b079', name: 'Sandstone Yellow' }, { color: '#d68f83', name: 'Terracotta' },
      { color: '#7289a8', name: 'Slate Blue' }, { color: '#98705b', name: 'Ochre' }, { color: '#85a486', name: 'Jade Green' },
    ],
    startle: 'hide', signature: 'happy',
  },
  sentinel: {
    en: 'Nut Sentinel', surface: 'metal', swatch: '#b9bdc2',
    keywords: 'Rule-abiding, holds grudges, solitary', move: 'Stands on edge and rolls along its rim', robot: 'Does not hide; walks up and glares at it', want: 'One unbroken patrol route',
    persona: 'A meticulous "neighbourhood guard". Loves rules, loves patrolling, a little bureaucratic, gruff on the outside and soft inside. It is not afraid of robots; it steps out to stare them down.',
    story: 'They say the first company to mine the metal planet dropped a nut. It lay in the conductive crust listening to radio for a few hundred years, and listening, it grew an eye. So the Sentinel recognises company robots, and holds the longest grudges. Every Sentinel has a patrol route of its own; each day it stands on edge and rolls one lap along its rim, and wherever it has rolled counts as its "beat".',
    up: [
      'A smooth, unbroken patrol route: it loves order, and ground the Leveler has flattened actually makes it happy',
      'Antennas on its beat: it listens to the broadcasts like a radio, and the more antennas the more at ease it is',
      'A clump of Coil Grass: a sentry box to lean against between rounds',
      'No other Sentinel on its beat (strongly territorial)',
    ],
    down: [
      'Its patrol route dug through: it cannot roll across, gets angry on the spot and screws itself tighter and tighter',
      'A robot in the way: it does not hide, it stands in front of the robot and glares; blocked for too long, it goes on strike and screws itself into the ground',
      'Water or ice nearby: it rusts, creaks as it moves, and its satisfaction slowly drains away',
      'Another Sentinel trespassing on its beat',
    ],
    weights: { fit: 0.6, stable: 0.25, quiet: 0, company: 0.15, plants: 0, note: 'Solitary: rewards having none of its kind nearby' },
    actions: [
      { id: 'patrol', label: 'Patrol', tip: 'Stands on edge, rolls along its rim there and back' },
      { id: 'tune', label: 'Tune', tip: 'The bolt on its head spins round, as if tuning a radio' },
      { id: 'angry', label: 'Angry', tip: 'Eye narrowed, shaking on the spot as it screws itself tight' },
      { id: 'hide', label: 'Strike', tip: 'Screws itself into the ground like a screw' },
    ],
    variants: {
      note: 'Three models in the nut family, each rolling its own way.',
      list: [
        { name: 'Hex Nut', tip: 'The standard model; it patrols standing on edge, rolling along its rim, fast and steady.' },
        { name: 'Square Nut', tip: 'The old model, four edges; it rolls by flopping from face to face, thump, thump. More stubborn than the hex, and the last to give way.' },
        { name: 'Nail', tip: 'A round shaft cannot roll, so it patrols hopping along on its point. When tuning it spins its head; on strike it nails itself into the ground.' },
      ],
      colorNote: 'Its colour depends on which company\'s machine it fell off',
    },
    palette: [
      { color: '#9aa0a8', name: 'Steel Grey' }, { color: '#c9a54a', name: 'Brass' }, { color: '#b87745', name: 'Copper' }, { color: '#6f8794', name: 'Blued Steel' },
    ],
    startle: 'angry', signature: 'patrol',
  },
  cairn: {
    en: 'Cap Cairn', surface: 'plastic', swatch: '#e29400',
    keywords: 'Excitable, a collector, lives in groups', move: 'Hops', robot: 'Collapses into a pile and pretends to be litter', want: 'More caps, more companions',
    persona: 'A party animal that is always excited. Loves collecting, loves showing off, loves a crowd, and spins and jumps the moment it is happy. Simple-minded; its moods come fast and go fast.',
    story: 'The plastic planet is the company\'s "recycling centre", and the Cap Cairns escaped from the recycling line. They believe the taller the stack, the more respect it earns, so they spend their lives looking for new caps to add to their heads; the tallest stack in the tribe is the chief. Cap Blooms are the gifts they pile up for someone they like.',
    up: [
      'The more companions the better: five or more and it is a party, everyone spinning together',
      'Finding a new plastic chip: the scraps the Miner digs out are treasure to them, so digging actually makes them happy',
      'Cap Blooms all around',
      'Uneven ground to climb: standing higher makes it look taller',
    ],
    down: [
      'Left alone: it takes off its top layer and sits hugging it, staring',
      'A layer shaken off by vibration: it cries, then stacks itself back up layer by layer',
      'The Leveler flattens the ground and clears away the "litter": its whole collection is gone',
      'A Cap Bloom taken apart',
    ],
    weights: { fit: 0.5, stable: 0.05, quiet: 0.05, company: 0.3, plants: 0.1, note: 'Plants: counts Cap Blooms only' },
    actions: [
      { id: 'excited', label: 'Excited', tip: 'Two spins on the spot, then a high jump' },
      { id: 'sad', label: 'Sad', tip: 'The top layer falls off, then climbs back up by itself' },
      { id: 'hide', label: 'Scared', tip: 'Collapses into a scatter of caps and pretends to be litter' },
    ],
    variants: {
      note: 'The variants are how many layers it has stacked, and in what order.',
      list: [
        { name: 'Three Layers', tip: 'An ordinary member; red, blue, orange is the classic stacking.' },
        { name: 'Two-Layer Shorty', tip: 'A youngster that has only just scraped together two caps; it hunts for new caps the hardest, and adds each one to its head the moment it finds it.' },
        { name: 'Five-Layer Chief', tip: 'The tallest stack in the tribe. A found oversized cap is wedged in the middle, wider above than below, so it wobbles the whole time it walks, but it is very proud.' },
      ],
      colorNote: 'The colour and order of every layer is random; each individual is shuffled anew',
    },
    palette: [
      { color: '#c4200e', name: 'Red' }, { color: '#e29400', name: 'Orange' }, { color: '#008a74', name: 'Green' },
      { color: '#1a48bd', name: 'Blue' }, { color: '#d9468f', name: 'Pink' }, { color: '#fff8e8', name: 'White' },
    ],
    startle: 'hide', signature: 'excited',
  },
  moss: {
    en: 'Fluff', surface: 'fur', swatch: '#ecd3b3',
    keywords: 'Lazy, homebody, hates the cold', move: 'Rolls', robot: 'Shrinks into a tight little ball, loose ends pulled out long', want: 'Quiet, and a "blanket"',
    persona: 'A lazy, clingy thing: a ball of yarn that blinks. A homebody that hates the cold, loves to sleep, and rolls whenever it could walk. Very good-natured; what it dreads most is going "bald" and having its loose ends pulled.',
    story: 'The fur planet moults once a year. The fallen fur is twisted into thread by the wind, wound round and round into a ball of yarn, and somewhere in its rolling a pair of brown eyes opens. There are always a few loose ends sticking out: the part of it not yet wound in. So a Fluff takes the whole planet for its mother, and the fur on the ground is its blanket. The company\'s line, "shear the planet every quarter", means to them having the blanket pulled off every three months.',
    up: [
      'Quiet: the fur planet carries only half the noise to begin with, which is just how they like it',
      'Edelweiss or a Felt Bush nearby, like being under a blanket',
      'Sunshine (the side of the planet facing the star)',
      'Huddled up with 1 or 2 companions for warmth (more gets too hot)',
    ],
    down: [
      'Shorn bald nearby: cold and exposed, it shivers without stopping',
      'Noise: it winds itself tight and small, every loose end pulled straight',
      'Too far from home: too lazy to walk, it rolls all the way back',
      'Water nearby: wet fur goes flat, the worst feeling of all',
    ],
    weights: { fit: 0.5, stable: 0.1, quiet: 0.25, company: 0.05, plants: 0.1 },
    actions: [
      { id: 'roll', label: 'Roll', tip: 'Rolls off to one side, then rolls back' },
      { id: 'cold', label: 'Cold', tip: 'Fur puffed up, shivering' },
      { id: 'sleepy', label: 'Sleepy', tip: 'Eyes closed, head tilted, body rising and falling' },
      { id: 'hide', label: 'Scared', tip: 'Shrinks into a tight little ball, loose ends pulled out long' },
    ],
    variants: {
      note: 'The variants are how tightly it is wound and how many loose ends stick out.',
      list: [
        { name: 'Standard Yarn Ball', tip: 'Wound just right, seven loose ends, the smoothest roller.' },
        { name: 'Tight Ball', tip: 'Wound tight and small, hardly a loose end to be seen. The tidiest, and the most afraid of the cold; always trying to burrow under the blanket.' },
        { name: 'Frizzy Ball', tip: 'Loosely wound, loops bulging, a dozen or more curly loose ends sticking out. Just woken up, or just caught by the wind.' },
      ],
      colorNote: 'Its colour follows the planet\'s coat in the season it moulted',
    },
    palette: [
      { color: ['#ecd3b3', '#e6c2ad', '#d7b48f', '#f2dcc0'], name: 'Milk Tea' },
      { color: ['#f2c4c8', '#e9a9b2', '#f7d9da', '#dca0a8'], name: 'Cherry Pink' },
      { color: ['#c9d6b8', '#b3c49f', '#dde6cf', '#a5b78f'], name: 'Matcha' },
      { color: ['#d9cde6', '#c6b5d9', '#e8e0f0', '#b8a5cf'], name: 'Taro' },
    ],
    startle: 'hide', signature: 'roll',
  },
  crystal: {
    en: 'Crystal Crown', surface: 'ice', swatch: '#a9d7e8',
    keywords: 'Sensitive, poetic, the most timid', move: 'Glides along the ground', robot: 'Turns to mist and condenses again somewhere else', want: 'Shade and Prism Blooms',
    persona: 'A sensitive, poetic artist. Every feeling shows on its body: happy, it glows; sad, it melts into water; startled, it turns to mist. The most timid, and the most beautiful.',
    story: 'A Crystal Crown is a "memory" the ice planet has condensed. Each crystal on its head remembers one winter it has lived through, so the older it is, the grander its crown. Its temperature follows its mood: the moment it is stirred, its body changes state. They never dig holes, because once they have become a puddle or a mist, nobody can find them.',
    up: [
      'Cold, quiet and shady: best of all in the shadow of the Penitentes',
      'A patch of Prism Blooms nearby: the same structure as itself, reassuring just to look at',
      'Night, when starlight makes the crystals on its crown sparkle',
      'No robot parked nearby',
    ],
    down: [
      'A robot parked too long: the heat melts the ground, and it melts into a puddle from sadness',
      'The vibration of digging: startled into mist, it condenses somewhere else a while later',
      'A Prism Bloom nearby shattered',
      'Direct sunlight',
    ],
    weights: { fit: 0.55, stable: 0.1, quiet: 0.3, company: 0.05, plants: 0 },
    actions: [
      { id: 'shine', label: 'Happy', tip: 'The crystals on its crown spin and glow' },
      { id: 'melt', label: 'Sad', tip: 'Melts into a puddle, then slowly freezes back' },
      { id: 'vapor', label: 'Startled', tip: 'Vanishes into a cloud of mist, then condenses again' },
      { id: 'angry', label: 'Angry', tip: 'Its crystals grow long and sharp' },
    ],
    variants: {
      note: 'The variants are the shape it first froze into.',
      list: [
        { name: 'Round Ice', tip: 'Frozen from a single drop of water; rounded, five crystals. The most common form.' },
        { name: 'Ice Cube', tip: 'A block frozen in a crack in the ice, its corners worn round since. Steadier, and a little slower to melt.' },
        { name: 'Ice Column', tip: 'A six-sided column grown among the Penitentes; the tallest, with only three long crystals on top.' },
      ],
      colorNote: 'The colour of the "core" inside it remembers which kind of winter it lived through',
    },
    palette: [
      { color: ['#cfeaf5', '#79cde0'], name: 'Ice Blue' },
      { color: ['#e9dff5', '#b59ad9'], name: 'Amethyst' },
      { color: ['#d9f2e4', '#88d59f'], name: 'Mint' },
      { color: ['#f6e3ec', '#df82c1'], name: 'Cherry Frost' },
    ],
    startle: 'vapor', signature: 'melt',
  },
}

export const isClayKind = (kind: ResidentKind): kind is ClayKind => kind in residentGuide
