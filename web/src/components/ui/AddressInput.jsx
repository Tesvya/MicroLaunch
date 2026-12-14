import { useEffect, useId, useRef, useState } from 'react'
import { LuMapPin } from 'react-icons/lu'
import { Input } from './Input'
import { suggestPlaces } from '../../services/places.service'

/**
 * Text box with address suggestions. Typing is never blocked: free text always works, suggestions only help.
 * Picking one replaces the last words typed (the server says where they start), so "12 Mabini St, San Jos" becomes
 * "12 Mabini St, San Jose, Tarlac". Keyboard: arrows move, Enter/Tab picks, Escape closes.
 */
export const AddressInput = ({ value = '', onChange, disabled, placeholder, ...rest }) => {
  const [items, setItems] = useState([])
  const [from, setFrom] = useState(0)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const timer = useRef(null), ctrl = useRef(null), skip = useRef(false), box = useRef(null)
  const listId = useId()

  useEffect(() => {
    if (skip.current) { skip.current = false; return }
    clearTimeout(timer.current); ctrl.current?.abort()
    const q = String(value || '')
    if (disabled || q.trim().length < 2) { setItems([]); setOpen(false); return }
    timer.current = setTimeout(async () => {
      ctrl.current = new AbortController()
      try {
        const r = await suggestPlaces(q, ctrl.current.signal)
        const p = r.data?.properties
        setItems(p?.suggestions || []); setFrom(p?.from ?? 0); setActive(-1); setOpen(Boolean(p?.suggestions?.length))
      } catch { /* a failed lookup just means no suggestions */ }
    }, 250)
    return () => { clearTimeout(timer.current); ctrl.current?.abort() }
  }, [value, disabled])

  useEffect(() => {
    const away = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', away); return () => document.removeEventListener('mousedown', away)
  }, [])

  const pick = (item) => {
    skip.current = true
    onChange(String(value).slice(0, from) + item.value)
    setOpen(false); setItems([]); setActive(-1)
  }
  const onKeyDown = (e) => {
    if (!open || !items.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % items.length) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)) }
    else if (e.key === 'Escape') setOpen(false)
    else if ((e.key === 'Enter' || e.key === 'Tab') && active >= 0) { e.preventDefault(); pick(items[active]) }
  }

  return (
    <div ref={box} className="relative">
      <Input
        {...rest} value={value} disabled={disabled} placeholder={placeholder} autoComplete="off"
        onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} onFocus={() => items.length && setOpen(true)}
        role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
      />
      {open ? (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-auto rounded-xl border border-ink-faint/30 bg-surface py-1 shadow-lg">
          {items.map((it, i) => (
            <li key={it.label} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(it) }} onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-start gap-2 px-3 py-2 text-sm ${i === active ? 'bg-ink-900/5 text-ink-900' : 'text-ink-900'}`}>
              <LuMapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
              <span>{it.label}<span className="ml-2 text-xs text-ink-muted">{it.kind === 'barangay' ? 'Barangay' : it.kind === 'city' ? 'City' : it.kind === 'municipality' ? 'Municipality' : 'Address'}</span></span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
