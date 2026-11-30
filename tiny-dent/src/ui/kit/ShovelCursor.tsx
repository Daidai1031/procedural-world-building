import { useEffect } from 'react'

// The ink shovel that stands in for the mouse (spec 3.6). Visual only: it never takes an event, and clicks go on as before.
// A press digs once; held past 260 ms it keeps digging and tosses small square pebbles every 300 ms.
// A modal dialog is drawn above everything else on the page, so while one is open the shovel and its pebbles live inside it.
// The shovel is built here rather than in JSX because it moves between parents.
const HX = 9, HY = 33
const PEBBLES = ['#8a7f6e', '#a89c86', '#6b6357', '#c9b99a', '#4f4a42', '#b5a58a']
const SHOVEL = `<svg viewBox="0 0 42 42"><g transform="rotate(45 21 21)" stroke="#353632" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
<path d="M14.6 4.3c2.2-.5 7.4-.7 12.6.1.7.9.6 2.4-.2 3.1-3.9.5-8.6.4-12.3-.1-.8-.8-.9-2.3-.1-3.1z" fill="#f0b93a"/>
<path d="M19.4 7.8l-.3 16.4M22.6 7.7l.2 16.6" fill="none"/>
<path d="M13.6 24.6c4.6-.9 10-.8 14.7.2.4 4.3-.3 8.4-2.6 11.3-1.6 2-3.3 3.4-4.8 4.1-1.8-.8-3.6-2.3-5-4.4-2-2.9-2.6-7-2.3-11.2z" fill="#8f8a80"/>
<path d="M17.2 28.4c.3 2.6 1.1 4.7 2.6 6.4" fill="none" stroke="#c9c3b6" stroke-width="1.6"/></g></svg>`

/** Where the shovel is drawn: the top open modal dialog if there is one, otherwise the page. */
const host = (): HTMLElement => {
  const open = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
  for (let i = open.length - 1; i >= 0; i -= 1) if (open[i].matches(':modal')) return open[i]
  return document.body
}

export function ShovelCursor() {
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const root = document.documentElement
    const shovel = document.createElement('div')
    shovel.className = 'shovel-cursor-tool'
    shovel.setAttribute('aria-hidden', 'true')
    shovel.innerHTML = SHOVEL
    document.body.appendChild(shovel)
    const follow = () => { const parent = host(); if (shovel.parentElement !== parent) parent.appendChild(shovel) }
    let x = 0, y = 0, down = false, holdTimer = 0, pebbleTimer = 0
    const sync = () => root.classList.toggle('shovel-cursor', fine.matches)
    sync()
    fine.addEventListener('change', sync)
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') { shovel.classList.remove('on'); return }
      follow()
      x = event.clientX; y = event.clientY
      shovel.style.transform = `translate(${x - HX}px,${y - HY}px)`
      shovel.classList.toggle('on', fine.matches)
    }
    const leave = () => shovel.classList.remove('on')
    const pebble = () => {
      const bit = document.createElement('i'), side = 2 + Math.round(Math.random() * 2.4)
      bit.className = 'shovel-pebble'
      bit.style.cssText = `width:${side}px;height:${side}px;background:${PEBBLES[Math.random() * PEBBLES.length | 0]}`
      host().appendChild(bit)
      const vx = (Math.random() - 0.35) * 140, vy = -(90 + Math.random() * 110), g = 520, life = 0.5 + Math.random() * 0.25, spin = (Math.random() - 0.5) * 540
      const frames: Keyframe[] = []
      for (let i = 0; i <= 8; i += 1) {
        const t = life * i / 8
        frames.push({ transform: `translate(${x - 4 + vx * t}px,${y - 2 + vy * t + g * t * t / 2}px) rotate(${spin * i / 8}deg)`, opacity: i < 6 ? 1 : 1 - (i - 5) / 3 })
      }
      bit.animate(frames, { duration: life * 1000, easing: 'linear' }).onfinish = () => bit.remove()
    }
    const burst = () => { if (reduced.matches) return; for (let i = 0, n = 3 + (Math.random() * 4 | 0); i < n; i += 1) pebble() }
    const press = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || !fine.matches) return
      down = true
      follow()
      shovel.classList.remove('dig'); void shovel.offsetWidth; shovel.classList.add('dig')
      holdTimer = window.setTimeout(() => {
        if (!down) return
        shovel.classList.remove('dig'); shovel.classList.add('digging')
        burst(); pebbleTimer = window.setInterval(burst, 300)
      }, 260)
    }
    const release = () => { down = false; window.clearTimeout(holdTimer); window.clearInterval(pebbleTimer); shovel.classList.remove('digging') }
    const ended = () => shovel.classList.remove('dig')
    // A dialog opening or closing under a still mouse moves the shovel too.
    const watch = new MutationObserver(follow), opened = new MutationObserver(follow)
    watch.observe(document.body, { childList: true })
    opened.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] })
    window.addEventListener('pointermove', move, { passive: true })
    // Capture, so the shovel digs even where a handler stops the event (the 3D canvas, a held button).
    window.addEventListener('pointerdown', press, { capture: true, passive: true })
    window.addEventListener('pointerup', release, true)
    window.addEventListener('pointercancel', release, true)
    window.addEventListener('blur', release)
    root.addEventListener('pointerleave', leave)
    shovel.addEventListener('animationend', ended)
    return () => {
      release()
      watch.disconnect()
      opened.disconnect()
      fine.removeEventListener('change', sync)
      root.classList.remove('shovel-cursor')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
      window.removeEventListener('blur', release)
      root.removeEventListener('pointerleave', leave)
      shovel.remove()
    }
  }, [])
  return null
}
