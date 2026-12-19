import { cp, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

// Keep the original URLs for links in the journal and presentations.
// [slug, title, stage poster, home card, accent wash, lead, decisions]
const pages = [
  ['creatures-clay', 'Residents', 'facet', 'residents', '#e3d9ee',
    'Nine procedural body studies came first. Five clay residents survived, one for each planet material, and each hides in a way that matches its ground.',
    ['Each body is built from its planet: a pebble, a metal nut, stacked plastic caps, a ball of wool, an ice drop.',
      'Moods read without words, through a tuck, a peek or a shake.',
      'Every species has its own body sound: pebble steps, springs, clattering caps, wool, crystal chimes.']],
  ['drifter-rig-nodes', 'Drifter', 'wave', 'drifter', '#f6e3b0',
    'The player’s character, built from an original turnaround sheet and rigged at its pivots so one model covers every motion in the game.',
    ['The face stays simple. A tilt of the helmet or a small wave does the talking.',
      'Eight clips share one rig: idle, walk, look, wave, kneel, sit, jump and drift.',
      'The rose badge and cape carry the colour; the suit stays quiet next to the planet.']],
  ['robot-design-choices', 'Robots', 'miner', 'robots', '#d3e2ea',
    'The crew was chosen on a component board: five rounds of options, each a 3D model at game scale. Voxel orbs, told apart by silhouette before colour.',
    ['Each role hangs its tool where you can see it from orbit: drill, roller, planting arms, dish.',
      'Status is one light: idle, working or blocked.',
      'All four share one palette file with the terrain, so the crew never fights the planet.']],
  ['vegetation-preview', 'Materials & Plants', 'metal', 'plants', '#d8eadb',
    'Every planet material grows plants made from what it is. Five surfaces, three plants each, each with three growth stages.',
    ['Rock keeps green trees, shrubs and wildflowers. Metal grows tin caps, coil grass and spark trees.',
      'Plastic grows brick trees, straw reeds and cap blooms. Fur grows edelweiss, puff balls and felt bushes.',
      'Ice grows frost ferns and prism blooms, and its penitentes lean towards the star.']],
  ['sidebar-redesign-preview', 'Game UI', '', 'ui', '#f6e3b0',
    'Paper and stamps. The interface borrows from a field handbook so it feels like part of the world, not a layer on top of it. What you see here is the game’s own interface, running live.',
    ['Controls sit at the edges so the planet stays in view.',
      'Fewer words: an icon and a few labels, never a paragraph.',
      'One close button, the same X, on every panel.']],
]
// The Game UI study frames the game itself (tiny-dent/src/ui/StudyView.tsx): [view, label, note]
const screens = [
  ['handbook', 'Handbook', 'A portrait and a few traits introduce each resident. Turn the pages from the tabs on its edge.'],
  ['planet', 'Crew and planet', 'Crew on the left, the planet board on the right. The planet itself stays in the middle, out of the way.'],
  ['encounter', 'Talking to a resident', 'The Drifter and a resident talk it over. Choose how to help, or leave them be. Each choice has a short note on what it costs.'],
  ['card', 'Field card', 'A small card keeps local details next to the action. Close it with the same X as every other panel.'],
  ['system', 'System overview', 'Pull back to see every world. Click a star to focus it, then press and hold the button below it to travel there.'],
]

const pad = n => String(n).padStart(2, '0')

export async function assembleDesign(root, output) {
  const images = path.join(output, 'images')
  const design = path.join(output, 'design')
  await mkdir(images, { recursive: true })
  await mkdir(design, { recursive: true })
  for (const name of ['week06_milestone_m1', 'week14_planet_screen']) {
    await cp(path.join(root, 'docs/media/weekly', name + '.jpg'), path.join(images, name + '.jpg'))
  }
  for (const [index, [id, title, poster, , wash, lead, decisions]] of pages.entries()) {
    const ui = id === 'sidebar-redesign-preview'
    const prev = pages[(index + pages.length - 1) % pages.length]
    const next = pages[(index + 1) % pages.length]
    const nav = pages.map(([slug, label], i) =>
      `<a href="/design/${slug}.html"${slug === id ? ' aria-current="page"' : ''}><b>${pad(i + 1)}</b> ${label}</a>`).join('')
    const screenButtons = screens.map(([view, label, note], i) =>
      `<button type="button" role="radio" aria-checked="${!i}" data-view="${view}"><i class="dot" aria-hidden="true"></i><span class="name">${label}</span><small>${note}</small></button>`).join('')
    const more = pages.filter(([slug]) => slug !== id).map(([slug, label, , card]) =>
      `<a class="more-card" href="/design/${slug}.html"><img src="/design/cards/${card}.webp" alt="" loading="lazy" width="800" height="800"><span>${label} <i aria-hidden="true">→</i></span></a>`).join('')
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Tiny Dent</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/design/studies.css">
</head>
<body data-page="${id}" style="--wash: ${wash}">
<header>
  <a class="back" href="/#design"><span aria-hidden="true">←</span> Making Tiny Dent</a>
  <nav aria-label="Design studies">${nav}</nav>
</header>
<main class="${ui ? 'interface' : 'model'}">
  <section class="stage" aria-label="${title} preview">
    ${ui ? `<iframe class="frame" src="/game/?ui=${screens[0][0]}" title="The game's own interface" loading="lazy"></iframe>` :
      `<img class="poster" src="/design/${poster}.webp" alt="${title}">
    <canvas hidden aria-label="Rotate model with arrow keys" tabindex="0"></canvas>
    <div class="tools" hidden><span>Drag to rotate</span><button id="reset">Reset view</button></div>`}
  </section>
  <aside>
    <p class="kicker">Design study <b>${pad(index + 1)}</b> / ${pad(pages.length)}</p>
    <h1>${title}</h1>
    <p class="lead">${lead}</p>
    <div id="options">${ui ? `<fieldset><legend>Screen</legend><div class="pick" role="radiogroup" aria-label="Screen">${screenButtons}</div></fieldset>` : ''}</div>
    ${ui ? '<a class="open-game" href="/game/">Play Tiny Dent →</a>' : '<a hidden id="fallback" href="/game/">Play Tiny Dent →</a>'}
  </aside>
</main>
<section class="decisions" aria-labelledby="decisions-title">
  <h2 id="decisions-title">What I decided</h2>
  <ol>${decisions.map(d => `<li>${d}</li>`).join('')}</ol>
</section>
<nav class="pager" aria-label="Previous and next study">
  <a href="/design/${prev[0]}.html" rel="prev"><small>← Previous</small>${prev[1]}</a>
  <a href="/design/${next[0]}.html" rel="next"><small>Next →</small>${next[1]}</a>
</nav>
<section class="more" aria-labelledby="more-title">
  <h2 id="more-title">More studies</h2>
  <div class="more-row">${more}</div>
</section>
<footer><a href="/">Tiny Dent</a><a class="play" href="/game/">Play DENT →</a></footer>
<script>document.querySelector('header [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })</script>
<script type="module" src="${ui ? '/design/interface.js' : '/scene/board-engine.js'}"></script>
</body>
</html>\n`
    await writeFile(path.join(design, id + '.html'), html)
  }
}
