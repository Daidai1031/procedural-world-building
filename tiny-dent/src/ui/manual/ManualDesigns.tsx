import { residentGuide, type ClayKind } from '../../content/residentGuide'
import { surfaces } from '../../content/surfaces'
import { pages, themeVars, type PageContext } from './manualPages'

export interface ManualProps { kind: ClayKind; page: number; setPage: (page: number) => void; onClose: () => void; context: PageContext }

const two = (n: number) => String(n).padStart(2, '0')

/** The resident manual (D-097): a page from an old geology report. Hairline frames, graph paper, plate numbers, a scan that wipes the page in. */
export function ResidentManual({ kind, page, setPage, onClose, context }: ManualProps) {
  const guide = residentGuide[kind], current = pages[page]
  return <div className="rm-plate" style={themeVars(kind)}>
    <div className="sheet"><div className="pg" key={page}>
      <div className="meta"><span>Ares-9 · Native residents</span>
        <span>Plate {two(page + 1)} / {two(pages.length)} <button type="button" className="rm-close" aria-label="Put away" onClick={onClose}>×</button></span></div>
      <h2>{guide.en}<em>{surfaces[guide.surface].name} · {current.title}</em></h2>
      <div><div className="art" data-pop={current.pop ? '' : undefined}><div className="bg" />{current.art(context)}</div><div className="ticks" /></div>
      <div className="fig"><span>Fig. {page + 1}: {current.title.toLowerCase()}</span><span><b />1 unit</span></div>
      <div className="txt">{current.text(context)}</div>
      <div className="nav">
        {page > 0 ? <button type="button" className="step" onClick={() => setPage(page - 1)}>‹ Prev</button> : <span />}
        <div className="nums">{pages.map((p, i) => <button type="button" key={p.title} className="num" aria-label={p.title} aria-current={i === page} onClick={() => setPage(i)}>{i + 1}</button>)}</div>
        {page < pages.length - 1 ? <button type="button" className="step next" onClick={() => setPage(page + 1)}>Next ›</button> : <span />}
      </div>
    </div></div>
  </div>
}
