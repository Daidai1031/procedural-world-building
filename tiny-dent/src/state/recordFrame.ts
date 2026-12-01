import { useEffect } from 'react'
import { create } from 'zustand'

/**
 * D-120: the recording layout, for screen recording the final-review video. The scene alone fills a 16:9 frame at the
 * window's top left, and the whole interface sits in a rail to its right, outside the frame and still in use.
 * `?record` opens the page in it; `?record=1080` makes the frame exactly 1920 × 1080 device pixels when the window
 * is big enough. ` (backquote) or F9 switches between it and the normal layout.
 */
export type RecordSize = 'fit' | '1080'

const param = new URLSearchParams(location.search).get('record')

export const useRecordFrame = create<{ on: boolean; size: RecordSize }>(() => ({
  on: param !== null,
  size: param === '1080' ? '1080' : 'fit',
}))

export function useRecordFrameKeys() {
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.code !== 'Backquote' && event.code !== 'F9') return
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return
      event.preventDefault()
      useRecordFrame.setState(state => ({ on: !state.on }))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
}

/** Marks the document while recording, for the CSS that hides everything but the scene. */
export function useRecordFrameDocument(recording: boolean, size: RecordSize) {
  useEffect(() => {
    const root = document.documentElement
    if (!recording) { root.removeAttribute('data-record'); return }
    root.setAttribute('data-record', size)
    root.style.setProperty('--record-dpr', String(window.devicePixelRatio || 1))
    return () => root.removeAttribute('data-record')
  }, [recording, size])
}
