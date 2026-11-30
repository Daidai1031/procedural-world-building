// Capture before the game's window shortcuts and the canvas event handlers.
export function lockGuideInteraction(controls: () => HTMLElement[]) {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const allowed = (event: Event) => controls().some(control => event.target instanceof Node && control.contains(event.target))
  const stop = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation() }
  const click = (event: Event) => { if (!allowed(event)) stop(event) }
  const press = (event: PointerEvent) => {
    if (allowed(event)) return
    const element = event.target as Element | null
    const control = element?.closest?.('button, a, input, select, textarea, [role="button"], [role="slider"], [contenteditable]')
    if (control) stop(event)
    // Keep native touch scrolling, but do not start the canvas's hold-to-land action.
    else if (element?.tagName === 'CANVAS' && event.button === 0) event.stopImmediatePropagation()
  }
  const key = (event: KeyboardEvent) => {
    const buttons = controls()
    if (event.key === 'Tab') {
      stop(event)
      if (event.type !== 'keydown') return
      const index = buttons.indexOf(document.activeElement as HTMLElement)
      buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus({ preventScroll: true })
    } else if (!allowed(event) || !['Enter', ' '].includes(event.key)) stop(event)
  }
  const focus = (event: FocusEvent) => { if (!allowed(event)) controls()[0]?.focus({ preventScroll: true }) }
  const clickEvents = ['click', 'dblclick', 'contextmenu']
  clickEvents.forEach(type => window.addEventListener(type, click, { capture: true, passive: false }))
  window.addEventListener('pointerdown', press, { capture: true, passive: false })
  window.addEventListener('keydown', key, { capture: true })
  window.addEventListener('keyup', key, { capture: true })
  window.addEventListener('focusin', focus, { capture: true })
  controls()[0]?.focus({ preventScroll: true })
  return () => {
    clickEvents.forEach(type => window.removeEventListener(type, click, { capture: true }))
    window.removeEventListener('pointerdown', press, { capture: true })
    window.removeEventListener('keydown', key, { capture: true })
    window.removeEventListener('keyup', key, { capture: true })
    window.removeEventListener('focusin', focus, { capture: true })
    if (previous?.isConnected) previous.focus({ preventScroll: true })
  }
}
