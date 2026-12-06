import { useCallback, useEffect, useRef, useState } from 'react'
import { useManilaTime } from '../hooks'
import { sections, site } from '../content'
import { Arrow } from './Art'

const num = (i: number) => String(i + 1).padStart(2, '0')
const socials = [
  ...site.socials.filter((s) => s.href),
  ...(site.email ? [{ label: 'Email', href: `mailto:${site.email}` }] : []),
]

function Socials() {
  if (!socials.length) return <p className="muted">[Add links in content.ts]</p>
  return (
    <ul className="socials">
      {socials.map((s) => (
        <li key={s.label}>
          <a href={s.href}>{s.label}</a>
        </li>
      ))}
    </ul>
  )
}

type Props = {
  active: string
  pinned: boolean
  onPin: (pinned: boolean) => void
  onMenuChange: (open: boolean) => void
}

/** Desktop rail (hover peeks, pin keeps it open) and the mobile full-screen menu. */
export function SideNav({ active, pinned, onPin, onMenuChange }: Props) {
  const time = useManilaTime()
  const index = sections.findIndex((s) => s.id === active)
  const [menu, setMenu] = useState<'closed' | 'open' | 'closing'>('closed')
  const menuOpen = menu === 'open'
  const menuButton = useRef<HTMLButtonElement>(null)
  const firstLink = useRef<HTMLAnchorElement>(null)
  const timer = useRef(0)

  // The menu wipes in from below and leaves upward, like the splash curtain.
  const onMenu = useCallback(
    (open: boolean) => {
      window.clearTimeout(timer.current)
      onMenuChange(open)
      if (open) {
        setMenu('open')
        timer.current = window.setTimeout(() => firstLink.current?.focus(), 300)
      } else {
        setMenu('closing')
        menuButton.current?.focus()
        timer.current = window.setTimeout(() => setMenu('closed'), 600)
      }
    },
    [onMenuChange],
  )

  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onMenu(false)
    document.addEventListener('keydown', onKey)
    document.documentElement.classList.add('locked')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.documentElement.classList.remove('locked')
    }
  }, [menuOpen, onMenu])

  return (
    <>
      <nav className="rail" aria-label="Sections" data-pinned={pinned}>
        <div className="rail__panel">
          <a className="rail__logo" href="#top" aria-label={`${site.name}, back to top`}>
            <span className="rail__mark">{site.name.charAt(0)}</span>
            <span className="rail__label">{site.name}</span>
          </a>
          <ol className="rail__list">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a
                  className="rail__item"
                  href={`#${s.id}`}
                  aria-current={active === s.id ? 'location' : undefined}
                >
                  <span className="rail__num">{num(i)}</span>
                  <span className="rail__label">{s.label}</span>
                  <Arrow />
                </a>
              </li>
            ))}
            <span
              className="rail__indicator"
              aria-hidden="true"
              style={{ transform: `translateY(${Math.max(index, 0) * 100}%)`, opacity: index < 0 ? 0 : 1 }}
            />
          </ol>
          <div className="rail__foot">
            <div className="rail__extra">
              <p>
                MNL <span className="tabular">{time}</span>
              </p>
              <Socials />
            </div>
            <button
              type="button"
              className="rail__pin"
              aria-expanded={pinned}
              aria-label={pinned ? 'Unpin navigation' : 'Pin navigation open'}
              onClick={() => onPin(!pinned)}
            >
              <Arrow />
            </button>
          </div>
        </div>
      </nav>

      <button
        ref={menuButton}
        type="button"
        className="menu-button"
        aria-expanded={menuOpen}
        aria-controls="menu"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        onClick={() => onMenu(!menuOpen)}
      >
        <span aria-hidden="true">{menuOpen ? '×' : '≡'}</span>
      </button>
      <div
        id="menu"
        className="menu"
        data-state={menu}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={menu !== 'open'}
      >
        <ol>
          {sections.map((s, i) => (
            <li key={s.id}>
              <a
                ref={i === 0 ? firstLink : undefined}
                href={`#${s.id}`}
                aria-current={active === s.id ? 'location' : undefined}
                onClick={() => onMenu(false)}
              >
                <span className="rail__num">{num(i)}</span> {s.label}
              </a>
            </li>
          ))}
        </ol>
        <div className="menu__foot">
          <p>
            MNL <span className="tabular">{time}</span>
          </p>
          <Socials />
        </div>
      </div>
    </>
  )
}
