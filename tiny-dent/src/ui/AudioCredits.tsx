import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import credits from '../../public/audio/CREDITS.md?raw'
import { audioContext, audioOutput } from '../audio/audioBus'
import { music, musicVolumeGain } from '../audio/musicManager'
import { previewTrack, trackGain } from '../audio/musicTracks'
import { CloseX } from './kit/CloseX'
import { Icon } from './kit/Icon'

function inline(text: string) {
  return text.split(/(\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s]+|`[^`]+`)/g).map((part, index) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    if (link || /^https?:\/\//.test(part)) return <a key={index} href={link?.[2] ?? part} target="_blank" rel="noreferrer">{link?.[1] ?? part}</a>
    return part.startsWith('`') ? <code key={index}>{part.slice(1, -1)}</code> : part
  })
}
export function AudioCredits({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const playing = useRef<HTMLAudioElement | null>(null)
  const previews = useRef(new Map<HTMLAudioElement, { source: MediaElementAudioSourceNode; gain: GainNode; compensation: number }>())
  useEffect(() => {
    const previous = document.activeElement
    const dialog = ref.current
    const players = previews.current
    const syncVolume = () => {
      for (const { gain, compensation } of players.values()) gain.gain.value = compensation * musicVolumeGain()
    }
    dialog?.showModal()
    window.addEventListener('tiny-dent:audio-settings', syncVolume)
    window.addEventListener('storage', syncVolume)
    return () => {
      window.removeEventListener('tiny-dent:audio-settings', syncVolume)
      window.removeEventListener('storage', syncVolume)
      dialog?.querySelectorAll('audio').forEach(audio => audio.pause())
      for (const { source, gain } of players.values()) {
        source.disconnect()
        gain.disconnect()
      }
      players.clear()
      if (playing.current) { playing.current = null; music.setPreviewing(false) }
      dialog?.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  function play(audio: HTMLAudioElement, compensation: number) {
    if (audio.paused) return
    if (!previews.current.has(audio)) {
      const context = audioContext()
      if (context.state !== 'running') void context.resume()
      const source = context.createMediaElementSource(audio)
      const gain = context.createGain()
      gain.gain.value = compensation * musicVolumeGain()
      source.connect(gain).connect(audioOutput())
      previews.current.set(audio, { source, gain, compensation })
    }
    const previous = playing.current
    playing.current = audio
    if (previous !== audio) previous?.pause()
    music.setPreviewing(true)
  }
  function stop(audio: HTMLAudioElement) {
    if (playing.current !== audio) return
    playing.current = null
    music.setPreviewing(false)
  }
  let title = ''
  return createPortal(<dialog ref={ref} className="audio-credits" aria-labelledby="audio-credits-title"
    onCancel={event => { event.preventDefault(); onClose() }} onKeyDown={event => event.stopPropagation()}>
    <header><h2 id="audio-credits-title" className="banner">Audio credits</h2><CloseX label="Close" onClick={onClose} /></header>
    <a className="audio-credits-doc" href={`${import.meta.env.BASE_URL}audio/CREDITS.md`} target="_blank" rel="noreferrer"><Icon name="scroll" />Complete credits document</a>
    {credits.split(/\r?\n/).filter(Boolean).map((line, index) => {
      if (line.startsWith('### ')) {
        title = line.slice(4)
        return <h3 key={index}>{title}</h3>
      }
      if (line.startsWith('## ')) return <h2 key={index}>{line.slice(3)}</h2>
      if (line.startsWith('# ')) return null
      const file = /^- File: `(music\/[^\s`]+)`$/.exec(line)?.[1]
      const track = file && previewTrack(file)
      if (!track) return <p key={index}>{inline(line.replace(/^- /, ''))}</p>
      return <div key={index}>
        <p>{inline(line.replace(/^- /, ''))}</p>
        <audio className="audio-credits-player" aria-label={`Listen to ${title}`} controls preload="none"
          src={`${import.meta.env.BASE_URL}audio/${file}`} onPlay={event => play(event.currentTarget, trackGain(track))}
          onPause={event => stop(event.currentTarget)} onEnded={event => stop(event.currentTarget)}
          onError={event => stop(event.currentTarget)} />
      </div>
    })}
  </dialog>, document.body)
}
export function CreditsButton() {
  const [open, setOpen] = useState(false)
  return <><button className="opening-audio-credits" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="noise" />Audio credits</button>{open && <AudioCredits onClose={() => setOpen(false)} />}</>
}
