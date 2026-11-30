import { getMusicVolume, setMusicVolume } from '../audio/musicManager'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getVolume, isSoundOn, setSoundOn, setVolume, unlockSound } from '../audio/surfaceAudio'
import { qualityModes, useQuality, type QualityMode } from '../state/quality'
import { Icon } from './kit/Icon'

const labels: Record<QualityMode, string> = { auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low' }

// The opening and the contractor screen, before the planet landing: the same rough stamp as the close key.
export function IntroMute() {
  const [on, setOn] = useState(isSoundOn)
  useEffect(() => {
    const sync = () => setOn(isSoundOn())
    window.addEventListener('tiny-dent:audio-settings', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('tiny-dent:audio-settings', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  const toggle = () => {
    const next = !on
    setSoundOn(next)
    setOn(next)
    if (next) unlockSound()
  }
  return <button type="button" className="close-x intro-mute" aria-pressed={!on} aria-label={on ? 'Mute' : 'Unmute'} title={on ? 'Mute' : 'Unmute'} onClick={toggle}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.5 9.5h3L11.5 5.5v13L7.5 14.5h-3z" />
      {on
        ? <path d="M15 9.2a3.4 3.4 0 0 1 0 5.6M17.6 6.6a6.6 6.6 0 0 1 0 10.8" />
        : <path d="M15.2 9.2 20.2 15M20.2 9.2 15.2 15" />}
    </svg>
  </button>
}

// SUR-13: the sound choice is kept between visits. The first press anywhere on the page unlocks audio.
export function SettingsMenu() {
  const [musicVolume, setMusicVolumeState] = useState(getMusicVolume)
  const [open, setOpen] = useState(false)
  const [on, setOn] = useState(isSoundOn)
  const [volume, setVolumeState] = useState(getVolume)
  const mode = useQuality(state => state.mode)
  const level = useQuality(state => state.level)
  const setMode = useQuality(state => state.setMode)
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    window.addEventListener('pointerdown', unlockSound, { once: true })
    return () => window.removeEventListener('pointerdown', unlockSound)
  }, [])
  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => { const target = event.target as Node
      if (!root.current?.contains(target) && !panel.current?.contains(target)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('pointerdown', away)
    window.addEventListener('keydown', escape)
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', escape) }
  }, [open])
  const toggleSound = () => {
    setSoundOn(!on)
    setOn(!on)
    if (!on) unlockSound()
  }
  const changeVolume = (value: number) => {
    setVolume(value)
    setVolumeState(value)
  }
  return <div className="settings-menu" ref={root}>
    <button type="button" className="topbar-icon" aria-label="Settings" title="Settings" aria-expanded={open} aria-controls="settings-panel" onClick={() => setOpen(value => !value)}><Icon name="gear" /></button>
    {open && createPortal(<div id="settings-panel" ref={panel} className="settings-panel" role="group" aria-label="Settings" style={{ top: (root.current?.getBoundingClientRect().bottom ?? 60) + 6, right: Math.max(12, window.innerWidth - (root.current?.getBoundingClientRect().right ?? 0)) }}>
      <div className="settings-row"><label htmlFor="sfx-volume">Sound effects</label>
        <div className="settings-volume">
          <button type="button" role="switch" aria-checked={!on} aria-label="Mute" onClick={toggleSound}>{on ? 'Mute' : 'Unmute'}</button>
          <input type="range" min="0" max="100" step="5" value={Math.round(volume * 100)} id="sfx-volume" disabled={!on}
            onChange={event => changeVolume(Number(event.target.value) / 100)} />
        </div></div>
      <div className="settings-row"><label htmlFor="music-volume">Music</label><input id="music-volume" type="range" min="0" max="100" step="5" disabled={!on} value={Math.round(musicVolume * 100)} onChange={event => { const value = Number(event.target.value) / 100; setMusicVolume(value); setMusicVolumeState(value) }} /></div>
      <div className="settings-row"><span>Performance</span>
        <div className="settings-choices" role="radiogroup" aria-label="Performance">
          {qualityModes.map(value => <button type="button" key={value} role="radio" aria-checked={mode === value} onClick={() => setMode(value)}>{labels[value]}</button>)}
        </div></div>
      {mode === 'auto' && <p className="settings-note">Auto is on {labels[level]} for now. It steps down if the game runs slowly.</p>}
    </div>, document.body)}
  </div>
}
