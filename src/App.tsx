import { useCallback, useEffect, useState } from 'react'
import { Module } from './components/Art'
import { CountUp } from './components/CountUp'
import { GuideRule, Guides } from './components/Guides'
import { Hero } from './components/Hero'
import { ProjectCard } from './components/ProjectCard'
import { SideNav } from './components/SideNav'
import { categories, experience, projects, sections, site } from './content'
import { storage, useScrollSpy } from './hooks'

const ALL = 'All'
const PIN_KEY = 'nav-pinned'

// Splash timeline (ms): name rises from its mask, holds, then the curtain wipes up.
const RISE_START = 100
const RISE = 800
const HOLD = 500
const WIPE = 900
const INTRO_TOTAL = RISE_START + RISE + HOLD + WIPE

/** index.html decides before first paint whether the splash plays (and shows the curtain). */
const firstIntro = document.documentElement.dataset.intro === 'play' ? 'play' : 'skip'

const socials = site.socials.filter((s) => s.href)
const hasContact = Boolean(site.email || site.cv || socials.length)

/** Contact actions and socials. Only those with a real URL are shown. */
function ContactLinks() {
  return (
    <div className="links">
      {site.email && (
        <a className="button button--solid" href={`mailto:${site.email}`}>
          Email me
        </a>
      )}
      {site.cv && (
        <a className="button" href={site.cv}>
          View CV
        </a>
      )}
      {socials.map((s) => (
        <a key={s.label} className="link" href={s.href}>
          {s.label}
        </a>
      ))}
    </div>
  )
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  const n = sections.findIndex((s) => s.id === id) + 1
  return (
    <h2 className="title" id={`${id}-title`}>
      <span className="title__num">{String(n).padStart(2, '0')}</span>
      {children}
    </h2>
  )
}

function App() {
  const [intro, setIntro] = useState<'play' | 'skip' | 'done'>(firstIntro)
  const [pinned, setPinned] = useState(() => storage.get(PIN_KEY) === 'true')
  const [menuOpen, setMenuOpen] = useState(false)
  const [category, setCategory] = useState(ALL)
  const [query, setQuery] = useState('')
  const active = useScrollSpy(sections.map((s) => s.id))

  useEffect(() => {
    if (intro !== 'play') return
    const root = document.documentElement
    const counter = document.getElementById('splash-count')
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    let cancelled = false
    let frame = 0
    let timer = 0
    // Start once the display face is ready (or after 700ms) so the name never swaps font mid-reveal.
    const fontReady = Promise.race([
      document.fonts.load('700 1em Tektur'),
      new Promise((resolve) => window.setTimeout(resolve, 700)),
    ])
    fontReady.then(() => {
      if (cancelled) return
      // Offset that centres the name (and its cursor) in the viewport; the CSS eases it back to 0 during the wipe.
      const name = document.querySelector<HTMLElement>('.hero__name')
      const parts = name ? [...name.querySelectorAll<HTMLElement>('.name-mask, .cursor')] : []
      if (name && parts.length) {
        const rects = parts.map((el) => el.getBoundingClientRect())
        const left = Math.min(...rects.map((r) => r.left))
        const right = Math.max(...rects.map((r) => r.right))
        const top = Math.min(...rects.map((r) => r.top))
        const bottom = Math.max(...rects.map((r) => r.bottom))
        name.style.setProperty('--splash-x', `${window.innerWidth / 2 - (left + right) / 2}px`)
        name.style.setProperty('--splash-y', `${window.innerHeight / 2 - (top + bottom) / 2}px`)
      }
      root.classList.add('intro-run')
      const start = performance.now()
      const loading = RISE_START + RISE + HOLD
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / loading)
        if (counter) counter.textContent = String(Math.round(t * 100)).padStart(3, '0')
        if (t < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
      timer = window.setTimeout(() => {
        root.dataset.intro = 'done'
        root.classList.remove('intro-run')
        // Lets the side nav slide in now that the curtain is gone.
        root.classList.add('intro-reveal')
        try {
          window.sessionStorage.setItem('intro-seen', '1')
        } catch {
          /* storage unavailable: the splash may play again next time */
        }
        setIntro('done')
      }, INTRO_TOTAL)
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [intro])

  const pin = useCallback((value: boolean) => {
    setPinned(value)
    storage.set(PIN_KEY, String(value))
  }, [])

  const [featured, ...rest] = projects
  const term = query.trim().toLowerCase()
  const visible = rest.filter(
    (p) =>
      (category === ALL || p.category === category) &&
      `${p.name} ${p.category} ${p.summary}`.toLowerCase().includes(term),
  )

  return (
    <div className="site" data-pinned={pinned}>
      <SideNav
        active={active}
        pinned={pinned}
        onPin={pin}
        onMenuChange={setMenuOpen}
      />

      <main className="main" inert={menuOpen}>
        <div className="frame">
          <Hero introDone={intro !== 'play'} />

          <section className="projects" id="projects" aria-labelledby="projects-title">
            <Guides />
            <GuideRule at="top" />
            <div className="section-head">
              <SectionTitle id="projects">
                Projects <CountUp value={projects.length} />
              </SectionTitle>
              <GuideRule at="bottom" />
            </div>
            <div className="featured">
              <ProjectCard project={featured} featured />
            </div>
            <div className="filters">
              <GuideRule at="top" />
              <GuideRule at="bottom" />
              <div className="filters__group" role="group" aria-label="Filter by type">
                {[ALL, ...categories].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={c === category}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <input
                id="search"
                name="search"
                type="search"
                autoComplete="off"
                aria-label="Search projects"
                placeholder="Search projects…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="grid">
              {visible.map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </div>
            <p className="empty" role="status">
              {visible.length === 0 && 'No projects match. Try another filter or search.'}
            </p>
          </section>

          <section className="experience" id="experience" aria-labelledby="experience-title">
            <div className="section-head">
              <SectionTitle id="experience">Experience</SectionTitle>
            </div>
            <ol className="jobs">
              {experience.map((job, i) => (
                <li key={i} className="job">
                  <p className="job__period">{job.period}</p>
                  <div>
                    <h3>{job.role}</h3>
                    <p className="job__org">{job.org}</p>
                  </div>
                  <p>{job.summary}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="contact" id="contact" aria-labelledby="contact-title">
            <div>
              <SectionTitle id="contact">Contact</SectionTitle>
              <p className="contact__lead">
                Ready to discuss <span>your project?</span>
              </p>
            </div>
            <Module />
            {hasContact ? <ContactLinks /> : <p className="muted">[Add your email, CV and social links]</p>}
          </section>
        </div>
      </main>
    </div>
  )
}

export default App
