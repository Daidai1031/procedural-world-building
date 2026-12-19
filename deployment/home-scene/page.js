// Sections fade in as they enter the viewport; the header marks the section being read.

const root = document.documentElement
root.classList.add('js')

const reveal = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue
    entry.target.classList.add('is-in')
    reveal.unobserve(entry.target)
  }
}, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })
document.querySelectorAll('[data-reveal]').forEach(element => reveal.observe(element))

const links = [...document.querySelectorAll('.app-nav a[href^="#"]')]
const sections = [...document.querySelectorAll('main > section[id]')]
const header = document.querySelector('.site-header')
let current
function markSection() {
  header?.classList.toggle('is-scrolled', scrollY > 8)
  const line = Math.max(header.offsetHeight + 12, innerHeight * 0.35)
  const active = sections.findLast(section => section.getBoundingClientRect().top <= line)
  if (current === active) return
  current = active
  for (const link of links) {
    if (link.hash === '#' + active?.id) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  }
}
addEventListener('scroll', markSection, { passive: true })
addEventListener('resize', markSection)
markSection()
