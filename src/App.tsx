import { useState } from 'react'
import { Blocks, Logo, Module, Wordmark } from './components/Art'
import { ProjectCard } from './components/ProjectCard'
import { categories, projects, site } from './content'

const ALL = 'All'

type LinkProps = { href?: string; className?: string; children: string }

/** A link once it has a URL, inactive text until then. */
function MaybeLink({ href, className, children }: LinkProps) {
  return href ? (
    <a className={className} href={href}>
      {children}
    </a>
  ) : (
    <span className={className}>{children}</span>
  )
}

function App() {
  const [category, setCategory] = useState(ALL)
  const [query, setQuery] = useState('')

  const [featured, ...rest] = projects
  const term = query.trim().toLowerCase()
  const visible = rest.filter(
    (p) =>
      (category === ALL || p.category === category) &&
      `${p.name} ${p.category} ${p.summary}`.toLowerCase().includes(term),
  )

  return (
    <div className="page" id="top">
      <header className="bar">
        <a className="brand" href="#top">
          <Logo />
          {site.name}
        </a>
        <nav aria-label="Main">
          <a href="#work">Work</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="socials">
          {site.socials.map((s) => (
            <MaybeLink key={s.label} href={s.href}>
              {s.label}
            </MaybeLink>
          ))}
        </div>
        <a className="button button--solid" href="#contact">
          Get in touch
        </a>
      </header>

      <main className="frame">
        <h1>
          <span className="sr-only">{site.name} portfolio</span>
          <Wordmark text="PORT_FOLIO" />
        </h1>

        <section className="hero" aria-label="Introduction">
          <div className="hero__intro">
            <p className="marker">{site.role}</p>
            <p>{site.intro}</p>
          </div>
          <div className="hero__count">
            <p>Projects</p>
            <strong>{String(projects.length).padStart(2, '0')}</strong>
          </div>
          <div className="hero__art">
            <Blocks />
          </div>
          <ProjectCard project={featured} featured />
        </section>

        <section id="work" aria-label="Work">
          <div className="filters">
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
              type="search"
              aria-label="Search projects"
              placeholder="Search"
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

        <footer className="contact" id="contact">
          <h2>
            Ready to discuss <span>your project?</span>
          </h2>
          <Module />
          <div className="contact__actions">
            <MaybeLink
              className="button button--solid"
              href={site.email && `mailto:${site.email}`}
            >
              Email me
            </MaybeLink>
            <MaybeLink className="button" href={site.cv}>
              Download CV
            </MaybeLink>
          </div>
        </footer>
      </main>
    </div>
  )
}

export default App
