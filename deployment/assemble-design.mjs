import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

// Publish the original studies without changing the standalone development boards.
export async function assembleDesign(root, output) {
  const images = path.join(output, 'images')
  const design = path.join(output, 'design')
  const boards = path.join(root, 'tiny-dent/docs/boards')
  await mkdir(images, { recursive: true })
  await mkdir(design, { recursive: true })
  for (const asset of [
    'weekly/week12_clay_cast.jpg', 'weekly/week11_plants_metal.jpg',
    'weekly/week14_manual_book.jpg', 'hardware/console_demo.jpg',
    'weekly/week06_milestone_m1.jpg', 'weekly/week14_planet_screen.jpg',
  ]) await cp(path.join(root, 'docs/media', asset), path.join(images, path.basename(asset)))

  const back = '<a class="study-back" href="/#design">← Design process</a>'
  for (const file of ['drifter-rig-nodes.html', 'robot-design-choices.html']) {
    const source = await readFile(path.join(boards, file), 'utf8')
    const link = back.replace('class="study-back"', 'style="display:inline-block;padding:12px 0;color:inherit;font:600 15px system-ui;text-underline-offset:4px"')
    await writeFile(path.join(design, file), source.replace('<header>', link + '<header>'))
  }

  const studies = [
    ['creatures-clay', 'Residents', 'Select a resident to see its expressions and variations.', 'week12_clay_cast'],
    ['vegetation-preview', 'Plants', 'Choose a material and watch its plants grow.', 'week11_plants_metal'],
    ['sidebar-redesign-preview', 'Interface', 'Three ways to fit the map, handbook and activity log into one sidebar.'],
  ]
  for (const [id, title, hint, poster] of studies) {
    const file = id + '.html'
    let html = await readFile(path.join(boards, file), 'utf8')
    html = html
      .replace(/<title>.*?<\/title>/, '<title>' + title + ' · Tiny Dent</title>')
      .replace(/<link [^>]*fonts\.g(?:oogleapis|static)[^>]*>/g, '')
      .replace(/@font-face\s*\{[^}]+node_modules[^}]+\}/g, '')
      .replace('</head>', '<link rel="stylesheet" href="/design/studies.css"></head>')
    if (poster) {
      html = html
        .replace(/<script type="importmap">[\s\S]*?<\/script>/, '')
        .replace(/import \* as THREE from 'three';[\s\S]*?BufferGeometryUtils\.js';/,
          "import { THREE, OrbitControls, mergeGeometries, mergeVertices } from '/scene/board-engine.js';")
        .replace(/<header>[\s\S]*?<\/header>/, '<header>' + back + '<h1>' + title + '</h1><p>' + hint + '</p></header>')
        .replace('<div class="canvas-wrap">', '<div class="canvas-wrap"><img class="study-poster" alt="' + title + '" src="/images/' + poster + '.jpg">')
        .replace('renderer.render(scene, camera);', 'renderer.render(scene, camera); if (!document.body.classList.contains("rendered")) document.body.classList.add("rendered");')
      if (!html.includes('/scene/board-engine.js') || !html.includes('classList.add("rendered")')) throw Error('Check board entry in ' + file)
    } else {
      html = html
        .replace(/<h1>.*?<\/h1>\s*<p class="lede">.*?<\/p>/, back + '<h1>' + title + '</h1><p class="lede">' + hint + '</p>')
      const captions = ['A grouped menu with a timeline.', 'An icon row above pinned notices.', 'A dark panel with keyboard shortcuts.']
      html = html.replace(/(<h2>[ABC] · .*?<\/h2>\s*)<p>.*?<\/p>/g, (_, heading) => heading + '<p>' + captions.shift() + '</p>')
    }
    if (!html.includes('class="study-back"') || html.includes('../../node_modules/')) throw Error('Check board paths in ' + file)
    await writeFile(path.join(design, file), html)
  }
}
