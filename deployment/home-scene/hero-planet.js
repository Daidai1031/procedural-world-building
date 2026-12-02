// The hero planets: a pre-rendered loop (home/videos/planets.*) of the five planets of the technical breakdown, each worked by
// its crew for CYCLE seconds, so the page costs a video decode and nothing else. It is rendered from planet.js (see its
// ?capture mode) by deployment/render-videos.md's steps. The name and dots under it follow the video's time.
const video = document.querySelector('.planet-video')
const name = document.querySelector('#planet-name')
const dots = [...document.querySelectorAll('#planet-dots i')]
const NAMES = ['Rock · Sphere', 'Plastic · Nail', 'Metal · Cube', 'Fur · Donut', 'Ice · Tetra']
const CYCLE = 20

if (video) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let shown = -1
  const follow = () => {
    const at = Math.min(NAMES.length - 1, Math.floor(video.currentTime / CYCLE))
    if (at !== shown) {
      shown = at
      if (name) name.textContent = NAMES[at]
      dots.forEach((dot, i) => dot.toggleAttribute('data-now', i === at))
    }
  }
  video.addEventListener('timeupdate', follow)
  if (reduced) video.pause()
  else new IntersectionObserver(([entry]) => { entry.isIntersecting ? video.play().catch(() => {}) : video.pause() }).observe(video)
  follow()
}
