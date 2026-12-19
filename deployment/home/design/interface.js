const zoom = document.querySelector('.zoom')
const image = zoom.querySelector('img')
const expand = document.querySelector('#expand')
const choices = document.querySelectorAll('[data-file]')
const viewer = document.createElement('dialog')
viewer.setAttribute('aria-label', 'Game screen')
const close = document.createElement('button')
close.textContent = 'Close ×'
close.onclick = () => viewer.close()
const detail = new Image()
viewer.append(close, detail)
document.body.append(viewer)

for (const button of choices) button.onclick = () => {
  choices.forEach(item => item.setAttribute('aria-pressed', String(item === button)))
  image.src = '/images/' + button.dataset.file + '.jpg'
  image.alt = 'Tiny Dent ' + button.textContent.trim()
  document.querySelector('aside .note').textContent = button.dataset.note
  zoom.setAttribute('aria-label', 'Enlarge ' + image.alt)
}
zoom.onclick = expand.onclick = () => {
  detail.src = image.src
  detail.alt = image.alt
  viewer.showModal()
  viewer.scrollTo(0, 0)
}
detail.onclick = () => viewer.close()
