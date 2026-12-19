// The Game UI study: the stage is the game itself, loaded in a frame with only its interface (/game/?ui=...).
const frame = document.querySelector('.frame')
const rows = document.querySelectorAll('.pick [data-view]')

for (const row of rows) row.onclick = () => {
  for (const other of rows) other.setAttribute('aria-checked', String(other === row))
  frame.src = '/game/?ui=' + row.dataset.view
}
