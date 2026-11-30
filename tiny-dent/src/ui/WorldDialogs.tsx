import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cloudConfigured, findWorld, listWorlds, loadWorld, worldKey, type WorldCard } from '../systems/cloudSave'
import { addFriend, loadFriends, removeFriend, saveFriends } from '../systems/friends'
import { describePresence, readPresence, type Presence } from '../systems/presence'
import { hasUnsavedChanges, loadRun, saveRun, useSession } from '../state/session'
import { CloseX } from './kit/CloseX'
import { Icon } from './kit/Icon'

function Dialog({ title, children, onClose, closeX }: { title: string; children: ReactNode; onClose?: () => void; closeX?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('button')?.focus()
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && onClose) onClose() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  return <div className="world-dialog-backdrop"><div className="world-dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref}>{closeX && <CloseX label="Close" disabled={!onClose} onClick={onClose} />}<h2>{title}</h2>{children}</div></div>
}

const when = (time: number) => time ? new Date(time).toLocaleString() : 'unknown time'

// A name that already has a world asks whether to pick it up or choose another name.
export function ReturningDialog({ card, onContinue, onCancel }: { card: WorldCard; onContinue: () => Promise<void>; onCancel: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <Dialog title={`Welcome back, ${card.name}.`} onClose={busy ? undefined : onCancel}>
    <p>Your world was last saved {when(card.updatedAt)}: {card.summary.planets} planet{card.summary.planets === 1 ? '' : 's'}, {card.summary.residents} residents.</p>
    {error && <p role="alert" className="world-dialog-error">{error}</p>}
    <div className="world-dialog-actions">
      <button className="crayon-btn sm" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await onContinue() } catch (e) { setError((e as Error).message); setBusy(false) } }}>{busy ? 'Loading…' : 'Continue my world'}</button>
      <button disabled={busy} className="world-dialog-quiet text-btn soft" onClick={onCancel}>Use another name</button>
    </div>
  </Dialog>
}

// Leaving the world: save first, or stay.
export function LeaveDialog({ onLeave, onStay }: { onLeave: () => void; onStay: () => void }) {
  const saving = useSession(state => state.saving)
  const [error, setError] = useState('')
  const saveAndLeave = async () => {
    setError('')
    try { if (await saveRun()) onLeave() } catch (e) { setError((e as Error).message) }
  }
  return <Dialog title="Save this world first?" onClose={saving ? undefined : onStay}>
    {error && <p role="alert" className="world-dialog-error">{error} Your world is still here.</p>}
    <div className="world-dialog-actions">
      <button className="crayon-btn sm" disabled={saving} onClick={saveAndLeave}>{saving ? 'Saving…' : 'Save and leave'}</button>
      <button disabled={saving} className="world-dialog-quiet text-btn soft" onClick={onStay}>Stay</button>
    </div>
  </Dialog>
}

// Other players' worlds, newest first. Opening one never writes to it.
export function VisitDialog({ onClose, ownName }: { onClose: () => void; ownName?: string }) {
  const [worlds, setWorlds] = useState<WorldCard[] | null>(null)
  const [error, setError] = useState('')
  const [opening, setOpening] = useState('')
  useEffect(() => {
    if (!cloudConfigured) { setError('Cloud saving is not configured for this build.'); return }
    listWorlds().then(setWorlds, e => setError((e as Error).message))
  }, [])
  const visit = async (card: Pick<WorldCard, 'key' | 'name'>) => {
    setOpening(card.key); setError('')
    try { loadRun(await loadWorld(card.name), card.name); onClose() } catch (e) { setError((e as Error).message); setOpening('') }
  }
  // SOC-04: friends are kept beside the world, and each opens straight to that home.
  const [friends, setFriends] = useState<string[] | null>(null)
  const [seen, setSeen] = useState<Record<string, Presence | null>>({})
  const [friendName, setFriendName] = useState('')
  const [friendBusy, setFriendBusy] = useState(false)
  useEffect(() => {
    if (!cloudConfigured || !ownName) return
    loadFriends(ownName).then(list => {
      setFriends(list)
      list.forEach(name => readPresence(name).then(presence => setSeen(current => ({ ...current, [worldKey(name)]: presence })), () => {}))
    }, e => setError((e as Error).message))
  }, [ownName])
  const changeFriends = async (next: string[]) => {
    await saveFriends(ownName!, next)
    setFriends(next)
  }
  const add = async () => {
    if (!ownName || !friends) return
    setError(''); setFriendBusy(true)
    try {
      const result = addFriend(friends, friendName, ownName)
      if (!result.ok) { setError(result.reason); return }
      const card = await findWorld(friendName)
      if (!card) { setError(`No world is saved under the name ${friendName.trim()}.`); return }
      // The saved spelling of the name is the one kept, so a typed "mira" lists as "Mira".
      const stored = addFriend(friends, card.name, ownName)
      if (stored.ok) await changeFriends(stored.friends)
      readPresence(card.name).then(presence => setSeen(current => ({ ...current, [card.key]: presence })), () => {})
      setFriendName('')
    } catch (e) { setError((e as Error).message) } finally { setFriendBusy(false) }
  }
  const forget = async (name: string) => {
    if (!friends) return
    try { await changeFriends(removeFriend(friends, name)) } catch (e) { setError((e as Error).message) }
  }
  const others = worlds?.filter(card => card.name.trim().toLowerCase() !== ownName?.trim().toLowerCase())
  return <Dialog title="Visit other worlds" onClose={opening ? undefined : onClose} closeX>
    {!worlds && !error && <p>Looking for worlds…</p>}
    {error && <p role="alert" className="world-dialog-error">{error}</p>}
    {ownName && friends && <section className="friend-list" aria-label="Friends">
      <h3><Icon name="people" />Friends</h3>
      {friends.length === 0 && <p>Add a friend by name to open their home from here.</p>}
      <ul className="world-list">{friends.map(name => {
        const { here, text } = describePresence(seen[worldKey(name)] ?? null, Date.now())
        return <li key={name} className="friend-row">
          <button disabled={!!opening} onClick={() => visit({ key: worldKey(name), name })}>
            <strong><i className="friend-dot" data-here={here} aria-hidden="true" />{name}</strong>
            <small>{opening === worldKey(name) ? 'Opening…' : text}</small>
          </button>
          <button className="friend-remove" aria-label={`Remove ${name} from friends`} title={`Remove ${name} from friends`} disabled={!!opening} onClick={() => forget(name)}><Icon name="minus" /></button>
        </li>
      })}</ul>
      <form className="friend-add" onSubmit={event => { event.preventDefault(); add() }}>
        <label>Add a friend<input value={friendName} maxLength={24} autoComplete="off" spellCheck={false} onChange={event => setFriendName(event.target.value)} /></label>
        <button type="submit" className="crayon-btn sm" disabled={friendBusy || !friendName.trim()}><Icon name="plus" />{friendBusy ? 'Looking…' : 'Add'}</button>
      </form>
    </section>}
    {others && others.length === 0 && <p>No one else has saved a world yet.</p>}
    {others && others.length > 0 && <h3><Icon name="globe" />Worlds</h3>}
    {others && others.length > 0 && <ul className="world-list">{others.map(card => <li key={card.key}>
      <button disabled={!!opening} onClick={() => visit(card)}>
        <strong>{card.name}</strong>
        <span className="world-list-stats"><span title="Planets"><Icon name="orbit" />{card.summary.planets}</span><span title="Residents"><Icon name="people" />{card.summary.residents}</span><span title="Pits"><Icon name="hole" />{card.summary.dug}</span>
          <span className="sr-only">{card.summary.planets} planet{card.summary.planets === 1 ? '' : 's'} · {card.summary.residents} residents · {card.summary.dug} pits</span></span>
        <small>{opening === card.key ? 'Opening…' : when(card.updatedAt)}</small>
      </button></li>)}</ul>}
  </Dialog>
}

// Tells the browser to warn before a tab closes with unsaved work. A tab cannot show its own dialog there.
export function useUnsavedWarning(active: boolean) {
  useEffect(() => {
    if (!active) return
    const warn = (event: BeforeUnloadEvent) => { if (hasUnsavedChanges()) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [active])
}
