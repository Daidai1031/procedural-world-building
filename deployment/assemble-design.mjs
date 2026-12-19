import { cp, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

// Keep the original URLs for links in the journal and presentations.
const pages = [
  ["creatures-clay","Residents","facet"],
  ["drifter-rig-nodes","Drifter","wave"],
  ["robot-design-choices","Robots","miner"],
  ["vegetation-preview","Materials & Plants","metal"],
  ["sidebar-redesign-preview","Game UI","week14_manual_book"]
]
const screens = [
  ['week14_manual_book', 'Handbook', 'A portrait and three traits introduce each resident.'],
  ['week14_planet_screen', 'Planet', 'The controls sit at the edges so the planet stays in view.'],
  ['week14_field_card', 'Field card', 'A small card keeps local details next to the action.'],
  ['week14_system_trains', 'Routes', 'Colored lines connect planets across the system.'],
]

export async function assembleDesign(root, output) {
  const images = path.join(output, 'images')
  const design = path.join(output, 'design')
  await mkdir(images, { recursive: true })
  await mkdir(design, { recursive: true })
  for (const name of ['week06_milestone_m1', ...screens.map(s => s[0])]) {
    await cp(path.join(root, 'docs/media/weekly', name + '.jpg'), path.join(images, name + '.jpg'))
  }
  for (const [id, title, poster] of pages) {
    const ui = id === 'sidebar-redesign-preview'
    const nav = pages.map(([slug, label]) =>
      `<a href="/design/${slug}.html"${slug === id ? ' aria-current="page"' : ''}>${label}</a>`).join('')
    const screenButtons = screens.map(([file, label, note], i) =>
      `<button data-file="${file}" data-note="${note}" aria-pressed="${!i}">${label}</button>`).join('')
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Tiny Dent</title>
<link rel="stylesheet" href="/design/studies.css">
</head>
<body data-page="${id}">
<header><a href="/#design">← Design process</a><nav aria-label="Design studies">${nav}</nav></header>
<main class="${ui ? 'interface' : 'model'}">
  <section class="stage" aria-label="${title} preview">
    ${ui ? `<button class="zoom" aria-label="Enlarge handbook" aria-haspopup="dialog"><img src="/images/${poster}.jpg" alt="Tiny Dent handbook"></button>` :
      `<img class="poster" src="/design/${poster}.webp" alt="${title}">
    <canvas hidden aria-label="Rotate model with arrow keys" tabindex="0"></canvas>
    <div class="tools" hidden><span>Drag to rotate</span><button id="reset">Reset view</button></div>`}
  </section>
  <aside>
    <h1>${title}</h1>
    <div id="options">${ui ? `<div class="choices">${screenButtons}</div>` : ''}</div>
    <p aria-live="polite">${ui ? screens[0][2] : ''}</p>
    ${ui ? '<button id="expand">Enlarge</button>' : '<a hidden id="fallback" href="/game/">Play Tiny Dent →</a>'}
  </aside>
</main>
<script type="module" src="${ui ? '/design/interface.js' : '/scene/board-engine.js'}"></script>
</body>
</html>\n`
    await writeFile(path.join(design, id + '.html'), html)
  }
}
