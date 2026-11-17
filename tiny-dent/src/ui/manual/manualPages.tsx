import type { CSSProperties, ReactNode } from 'react'
import { residentGuide, sizeNote, type ClayKind } from '../../content/residentGuide'
import { surfaces } from '../../content/surfaces'
import { ManualSlot } from './ManualSlot'

// The six pages of a species' manual. Both designs read the same pages; they differ in the frame around them.
// Everything the pages say is read from content/residentGuide.ts, as written there.

export interface PageContext { kind: ClayKind; here: readonly number[]; color: number; setColor: (index: number) => void }
export interface ManualPage { title: string; /** The page's figure breaks out of its frame at the top. */ pop: boolean; art(c: PageContext): ReactNode; text(c: PageContext): ReactNode }

/** One muted colour family per species: [base, deep]. Drawn from the species' material, kept to the game's low-saturation range. */
const theme: Record<ClayKind, readonly [string, string]> = {
  facet: ['#8f84a0', '#5c5170'], sentinel: ['#7d8996', '#4d5964'], cairn: ['#b5654f', '#7f3f2e'], moss: ['#b99a6b', '#7d643c'], crystal: ['#6ea3b5', '#3f6f80'],
}
export const themeVars = (kind: ClayKind) => ({ '--a': theme[kind][0], '--d': theme[kind][1] }) as CSSProperties

const swatch = (color: string | readonly string[]) =>
  Array.isArray(color) ? `linear-gradient(135deg, ${color[0]} 50%, ${color[1] ?? color[0]} 50%)` : (color as string)

/** A list line that names its cause before a colon ("A robot working nearby: scared, ...") shows the cause in bold, so the list can be skimmed. The words are untouched. */
const lead = (line: string): ReactNode => {
  const at = line.indexOf(': ')
  return at > 0 ? <><b>{line.slice(0, at)}</b>{line.slice(at)}</> : line
}

export const pages: readonly ManualPage[] = [
  {
    title: 'Portrait', pop: true,
    art: ({ kind }) => <ManualSlot type="portrait" kind={kind} />,
    text: ({ kind }) => { const g = residentGuide[kind]; return <><p>{g.persona}</p><p className="note">Material: {surfaces[g.surface].name}. Click them to see them act.</p></> },
  },
  {
    title: 'Character', pop: true,
    art: ({ kind }) => <ManualSlot type="hero" kind={kind} />,
    text: ({ kind }) => { const g = residentGuide[kind]; return <dl className="rm-facts">
      <div><dt>Character</dt><dd>{g.keywords}</dd></div><div><dt>How it moves</dt><dd>{g.move}</dd></div>
      <div><dt>When a robot comes</dt><dd>{g.robot}</dd></div><div><dt>Wants most</dt><dd>{g.want}</dd></div></dl> },
  },
  {
    title: 'Story', pop: false,
    art: ({ kind }) => <ManualSlot type="crowd" kind={kind} />,
    text: ({ kind }) => <p style={{ lineHeight: 1.5 }}>{residentGuide[kind].story}</p>,
  },
  {
    title: 'Satisfaction', pop: false,
    art: ({ kind }) => { const a = residentGuide[kind].actions; return <div className="moodpair">
      <figure><ManualSlot type="mood0" kind={kind} />{a[0].label}</figure><figure><ManualSlot type="mood1" kind={kind} />{a[a.length - 1].label}</figure></div> },
    text: ({ kind }) => { const g = residentGuide[kind]; return <div className="cols">
      <div className="up"><h4>Satisfaction goes up</h4><ul>{g.up.map(line => <li key={line}>{lead(line)}</li>)}</ul></div>
      <div className="down"><h4>Satisfaction goes down</h4><ul>{g.down.map(line => <li key={line}>{lead(line)}</li>)}</ul></div></div> },
  },
  {
    title: 'Emotions', pop: false,
    art: ({ kind }) => <div className="emogrid">{residentGuide[kind].actions.map(a => <figure key={a.id}><ManualSlot type={`emo:${a.id}`} kind={kind} />{a.label}</figure>)}</div>,
    text: ({ kind }) => <ul>{residentGuide[kind].actions.map(a => <li key={a.id}><b>{a.label}</b>: {a.tip}</li>)}</ul>,
  },
  {
    title: 'Variants', pop: true,
    art: ({ kind, color }) => <ManualSlot type="variants" kind={kind} color={color} />,
    text: ({ kind, here, color, setColor }) => { const g = residentGuide[kind]; return <>
      <p>{g.variants.note}</p>
      <ol className="vlist">{g.variants.list.map((v, i) => <li key={v.name} data-here={here[i] > 0}><b>{v.name}</b>: {v.tip}
        <span className="count">{here[i] > 0 ? `${here[i]} living here` : 'None here'}</span></li>)}</ol>
      <p className="note"><b>Colour</b>: {g.variants.colorNote}. Pick one to try it on all three.</p>
      <div className="chips">{g.palette.map((c, i) => <button type="button" key={c.name} aria-label={c.name} aria-pressed={i === color} onClick={() => setColor(i)}>
        <i style={{ background: swatch(c.color) }} /></button>)}</div>
      <p className="note">{sizeNote}</p></> },
  },
]
