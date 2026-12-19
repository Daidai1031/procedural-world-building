// Behind the Game: the technical breakdown as a pre-rendered video (home/videos/breakdown.*), so the page plays it for the
// cost of a video decode. The four parts beneath it light up in turn as it plays; pressing one jumps to its start.
// It plays while on screen and pauses when not.
const video = document.querySelector('.bd-video')
const boards = [...document.querySelectorAll('.bd-boards button')]

if (video) {
  const starts = boards.map(button => Number(button.dataset.start))
  let shown = -2
  const follow = () => {
    const t = video.currentTime
    let part = -1
    starts.forEach((start, i) => { if (t >= start) part = i })
    if (part !== shown) { shown = part; boards.forEach((button, i) => { button.toggleAttribute('data-now', i === part); button.setAttribute('aria-pressed', String(i === part)) }) }
  }
  video.addEventListener('timeupdate', follow)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!reduced) new IntersectionObserver(([entry]) => { entry.isIntersecting ? video.play().catch(() => {}) : video.pause() }, { threshold: 0.35 }).observe(video)
  boards.forEach(button => button.addEventListener('click', () => {
    video.currentTime = Number(button.dataset.start)
    video.play().catch(() => {})
    video.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'nearest' })
  }))
}
