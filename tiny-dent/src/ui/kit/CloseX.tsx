import type { ButtonHTMLAttributes } from 'react'

// The one close key (spec 3.4): a square stamp in the panel's top-right corner. The label stays the old button's words.
export function CloseX({ label, size, className, ...rest }: { label: string; size?: 'sm' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" aria-label={label} title={label} {...rest} className={['close-x', size === 'sm' ? 'sm' : '', className ?? ''].filter(Boolean).join(' ')}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
  </button>
}
