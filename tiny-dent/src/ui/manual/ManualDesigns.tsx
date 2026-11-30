import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { residentGuide, sizeNote, type ClayKind } from '../../content/residentGuide'
import { surfaces } from '../../content/surfaces'
import { CloseX } from '../kit/CloseX'
import { Icon, type IconName } from '../kit/Icon'
import { ManualSlot } from './ManualSlot'
import { pages, themeVars, type PageContext } from './manualPages'

export interface ManualProps {
  kind: ClayKind; page: number; setPage: (page: number) => void; onClose: () => void; context: PageContext
  /** How many of this species live here, and their mean satisfaction (0 to 1), for the Satisfaction page. */
  mood?: { count: number; comfort: number }
}

/** The tab icon for each page, by the page's title in manualPages.tsx. */
const tabIcons: Record<string, IconName> = { Portrait: 'eye', Character: 'chat', Story: 'scroll', Satisfaction: 'heart', Emotions: 'smile', Variants: 'palette' }

/** A guide line, short enough for a tile: the cause before its colon. The whole line is the tile's tooltip. */
const short = (line: string) => { const at = line.indexOf(': '); return at > 0 ? line.slice(0, at) : line }
const firstSentence = (text: string) => text.match(/^[^.!?]+[.!?]/)?.[0] ?? text

/** An icon for a satisfaction line, read from its words. */
function lineIcon(line: string, up: boolean): IconName {
  const l = short(line).toLowerCase()
  if (/robot|machine/.test(l)) return 'robot'
  if (/alone|lonely|no companion|by itself|to itself|solitary/.test(l)) return 'one'
  if (/tree|canopy/.test(l)) return 'tree'
  if (/bloom|flower|plant|grass|fern|blanket|moss/.test(l)) return 'sprout'
  if (/slag|gift|chip|cap\b|shiny|crystal/.test(l)) return 'gem'
  if (/compan|friend|neighbo|group|cuddle|party|together|trespass/.test(l)) return 'people'
  if (/walk|far|long way|route|patrol/.test(l)) return 'feet'
  if (/dug|broken|shatter|taken apart|flatten|shorn|shear|crack/.test(l)) return 'crack'
  if (/noise|shak|loud|digging/.test(l)) return 'noise'
  if (/water|wet|ice|rain/.test(l)) return 'drop'
  if (/sun|warm|light/.test(l)) return 'sun'
  if (/new|curious/.test(l)) return 'spark'
  if (/quiet|still|shade|night|cold/.test(l)) return 'mute'
  if (/hole|home|burrow/.test(l)) return 'hole'
  if (/antenna/.test(l)) return 'antenna'
  return up ? 'heart' : 'frown'
}

function Name({ kind }: { kind: ClayKind }) {
  const guide = residentGuide[kind]
  return <div className="rm-name"><h2 className="banner">{guide.en}</h2>
    <span className="rm-material"><i style={{ background: guide.swatch }} aria-hidden="true" />{surfaces[guide.surface].name}</span></div>
}

function Heading({ icon, children }: { icon: IconName; children: ReactNode }) {
  return <h3 className="rm-heading"><Icon name={icon} />{children}</h3>
}

/** The two facing pages for each page of the manual. Everything they say is read from content/residentGuide.ts. */
function spread(title: string, c: PageContext, mood: ManualProps['mood']): [ReactNode, ReactNode] {
  const g = residentGuide[c.kind]
  switch (title) {
    case 'Portrait': return [
      <><div className="rm-stage"><ManualSlot type="portrait" kind={c.kind} /></div><Name kind={c.kind} /></>,
      <><Heading icon="eye">Portrait</Heading><div className="rm-text"><p>{g.persona}</p></div>
        <p className="rm-note"><Icon name="pointer" />Click them to see them act.</p></>]
    case 'Character': return [
      <><div className="rm-portrait"><ManualSlot type="hero" kind={c.kind} /></div><Name kind={c.kind} />
        <ul className="rm-tags">{g.keywords.split(/,\s*/).map(word => <li key={word}>{word[0].toUpperCase() + word.slice(1)}</li>)}</ul>
        <blockquote className="rm-quote" title={g.persona}>“{firstSentence(g.persona)}”</blockquote></>,
      <><Heading icon="chat">Character</Heading>
        <ul className="rm-facts-list">{([['feet', g.move, 'How it moves'], ['robot', g.robot, 'When a robot comes'], ['heart', g.want, 'Wants most']] as const)
          .map(([icon, text, label]) => <li key={label}><span className="rm-tile-icon"><Icon name={icon} /></span><div><b>{text}</b><small>{label}</small></div></li>)}</ul></>]
    case 'Story': return [
      <><div className="rm-stage"><ManualSlot type="crowd" kind={c.kind} /></div><Name kind={c.kind} /></>,
      <><Heading icon="scroll">Story</Heading><div className="rm-text"><p>{g.story}</p></div></>]
    case 'Satisfaction': {
      const a = g.actions
      return [
        <><Heading icon="heart">Mood</Heading>
          <div className="rm-moods">{[['mood0', a[0].label, 'smile'], ['mood1', a[a.length - 1].label, 'frown']].map(([slot, label, icon]) =>
            <figure key={slot}><div className="rm-portrait sm"><ManualSlot type={slot as 'mood0' | 'mood1'} kind={c.kind} /></div>
              <figcaption className="rm-badge"><Icon name={icon as IconName} />{label}</figcaption></figure>)}</div>
          {mood && mood.count > 0 && <div className="rm-meter-row"><Heading icon="pebble">Here now · {Math.round(mood.comfort * 100)}%</Heading>
            <div className="rm-meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(mood.comfort * 100)} aria-label={`Satisfaction of the ${mood.count} here`}>
              <i style={{ width: `${Math.round(mood.comfort * 100)}%` }} /></div></div>}</>,
        <><h3 className="rm-heading up"><Icon name="heart" />Happier when</h3>
          <ul className="rm-tiles up">{g.up.map(line => <li key={line} title={line}><span className="rm-tile-icon"><Icon name={lineIcon(line, true)} /></span>{short(line)}</li>)}</ul>
          <h3 className="rm-heading down"><Icon name="crack" />Sadder when</h3>
          <ul className="rm-tiles down">{g.down.map(line => <li key={line} title={line}><span className="rm-tile-icon"><Icon name={lineIcon(line, false)} /></span>{short(line)}</li>)}</ul></>]
    }
    case 'Emotions': return [
      <><Heading icon="smile">Emotions</Heading><div className="rm-emogrid">{g.actions.map(a => <figure key={a.id}><ManualSlot type={`emo:${a.id}`} kind={c.kind} /><figcaption>{a.label}</figcaption></figure>)}</div></>,
      <><Heading icon="smile">How it shows</Heading>
        <ul className="rm-facts-list">{g.actions.map(a => <li key={a.id}><div><b>{a.label}</b><small>{a.tip}</small></div></li>)}</ul></>]
    default: return [
      <><Heading icon="palette">Variants</Heading><div className="rm-stage"><ManualSlot type="variants" kind={c.kind} color={c.color} /></div>
        <div className="rm-swatches" role="group" aria-label="Colour">{g.palette.map((p, i) => <button type="button" key={p.name} aria-label={p.name} title={p.name} aria-pressed={i === c.color} onClick={() => c.setColor(i)}>
          <i style={{ background: Array.isArray(p.color) ? `linear-gradient(135deg, ${p.color[0]} 50%, ${p.color[1] ?? p.color[0]} 50%)` : p.color as string }} /></button>)}</div>
        <p className="rm-note" title={`${g.variants.colorNote}. Pick one to try it on all three.`}><Icon name="palette" />{g.variants.colorNote}</p></>,
      <><Heading icon="palette">Three looks</Heading><p className="rm-note">{g.variants.note}</p>
        <ul className="rm-facts-list">{g.variants.list.map((v, i) => <li key={v.name} title={v.tip} data-here={c.here[i] > 0}><div><b>{v.name}</b><small>{v.tip}</small></div>
          <span className="rm-count">{c.here[i] > 0 ? `${c.here[i]} here` : 'None here'}</span></li>)}</ul>
        <p className="rm-note">{sizeNote}</p></>]
  }
}

/** How long a leaf takes to turn, and when (under the leaf) the page it is landing on swaps to the new one. */
const TURN_MS = 700, SWAP_MS = 380

/** The resident manual (D-097), UI restyle 5.8: an open book of two pages, the page tabs outside its right edge. */
export function ResidentManual({ kind, page, setPage, onClose, context, mood }: ManualProps) {
  const guide = residentGuide[kind]
  const view = (index: number) => spread(pages[index].title, context, mood)
  // A turn, as a real book does it. Forward: the right leaf lifts (its face is the old right page), turns over the spine
  // and lands on the left (its back is the new left page); the new right page is underneath from the start. Back: the
  // mirror image. The side the leaf lands on keeps the old page until the leaf covers it, then swaps unseen.
  const [turn, setTurn] = useState<{ from: number; to: number; landed: boolean } | null>(null)
  const shown = useRef(page)
  useLayoutEffect(() => {
    if (shown.current === page) return
    const from = shown.current
    shown.current = page
    if (window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 720px)').matches) return
    setTurn({ from, to: page, landed: false })
    const swap = window.setTimeout(() => setTurn(current => current && { ...current, landed: true }), SWAP_MS)
    const end = window.setTimeout(() => setTurn(null), TURN_MS)
    return () => { window.clearTimeout(swap); window.clearTimeout(end) }
  }, [page])
  const dir = turn ? (turn.to > turn.from ? 'next' : 'prev') : null
  const [newLeft, newRight] = view(page)
  const old = turn ? view(turn.from) : null
  // Which page each side of the book shows right now, keyed by page so a side only remounts when its page changes.
  const leftIndex = turn && dir === 'next' && !turn.landed ? turn.from : page
  const rightIndex = turn && dir === 'prev' && !turn.landed ? turn.from : page
  const leftContent = leftIndex === page ? newLeft : old![0]
  const rightContent = rightIndex === page ? newRight : old![1]
  return <div className="rm-book" style={themeVars(kind)} data-surface={guide.surface}>
    <nav className="rm-tabs" aria-label="Manual pages">{pages.map((p, i) => <button type="button" key={p.title} className="rm-tab" aria-label={p.title} title={p.title}
      aria-current={i === page} onClick={() => setPage(i)}><Icon name={tabIcons[p.title] ?? 'book'} /></button>)}</nav>
    <div className="rm-sheet">
      <CloseX label="Put away" onClick={onClose} />
      <div className="rm-spread" data-turning={dir ?? undefined}>
        {turn && old && <div className="rm-leaf" key={`${turn.from}-${turn.to}`} data-turn={dir} aria-hidden="true" inert>
          <div className={dir === 'next' ? 'rm-leaf-face rm-page rm-page-right' : 'rm-leaf-face rm-page'}>{dir === 'next' ? old[1] : old[0]}</div>
          <div className={dir === 'next' ? 'rm-leaf-face rm-leaf-back rm-page' : 'rm-leaf-face rm-leaf-back rm-page rm-page-right'}>{dir === 'next' ? newLeft : newRight}</div>
        </div>}
        <section className="rm-page" key={`left-${leftIndex}`}>{leftContent}</section>
        <section className="rm-page rm-page-right">
          <div className="rm-page-body" key={`right-${rightIndex}`}>{rightContent}</div>
          <div className="rm-pager">
            <button type="button" className="rm-arrow" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><Icon name="left" /></button>
            <span className="rm-dots" aria-hidden="true">{pages.map((p, i) => <i key={p.title} data-on={i === page} />)}</span>
            <button type="button" className="rm-arrow" aria-label="Next page" disabled={page === pages.length - 1} onClick={() => setPage(page + 1)}><Icon name="right" /></button>
          </div>
        </section>
      </div>
    </div>
  </div>
}
