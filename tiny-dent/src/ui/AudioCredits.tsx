import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import credits from '../../public/audio/CREDITS.md?raw'

function inline(text: string) {
  return text.split(/(\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s]+|`[^`]+`)/g).map((part, index) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    if (link || /^https?:\/\//.test(part)) return <a key={index} href={link?.[2] ?? part} target="_blank" rel="noreferrer">{link?.[1] ?? part}</a>
    return part.startsWith('`') ? <code key={index}>{part.slice(1, -1)}</code> : part
  })
}
export function AudioCredits({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const previous = document.activeElement
    ref.current?.showModal()
    return () => { ref.current?.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus() }
  }, [])
  return createPortal(<dialog ref={ref} className="audio-credits" aria-labelledby="audio-credits-title"
    onCancel={event => { event.preventDefault(); onClose() }} onKeyDown={event => event.stopPropagation()}>
    <header><h2 id="audio-credits-title">Audio credits</h2><button type="button" onClick={onClose}>Close</button></header>
    <a href={`${import.meta.env.BASE_URL}audio/CREDITS.md`} target="_blank" rel="noreferrer">Complete credits document</a>
    {credits.split(/\r?\n/).filter(Boolean).map((line, index) => line.startsWith('### ') ? <h3 key={index}>{line.slice(4)}</h3>
      : line.startsWith('## ') ? <h2 key={index}>{line.slice(3)}</h2>
      : line.startsWith('# ') ? null : <p key={index}>{inline(line.replace(/^- /, ''))}</p>)}
  </dialog>, document.body)
}
export function CreditsButton() {
  const [open, setOpen] = useState(false)
  return <><button className="opening-audio-credits" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>Audio credits</button>{open && <AudioCredits onClose={() => setOpen(false)} />}</>
}
