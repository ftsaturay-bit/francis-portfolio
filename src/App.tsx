import { useState } from 'react'
import { Blocks, Logo, Module, Wordmark } from './components/Art'
import { ProjectCard } from './components/ProjectCard'
import { categories, projects, site } from './content'

const ALL = 'All'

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
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </nav>
        {hasContact && (
          <a className="button button--solid" href="#contact">
            Get in touch
          </a>
        )}
      </header>

      <main className="frame">
        <h1>
          <span className="sr-only">{site.name}</span>
          <Wordmark text="FRANCIS_" />
        </h1>

        <section className="hero" aria-label="Introduction">
          <div className="hero__portrait">
            {site.portrait ? (
              <img src={site.portrait} alt={`Portrait of ${site.name}`} width={640} height={800} />
            ) : (
              <div className="placeholder" aria-hidden="true">
                [Your photo]
              </div>
            )}
          </div>
          <div className="hero__intro">
            <p className="hero__role">{site.role}</p>
            <p>{site.intro}</p>
            <p className="marker">{site.now}</p>
            {hasContact && <ContactLinks />}
          </div>
          <ProjectCard project={featured} featured />
        </section>

        <section id="work" aria-labelledby="work-title">
          <h2 className="title" id="work-title">
            Work <span>{String(projects.length).padStart(2, '0')}</span>
          </h2>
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

        <section className="about" id="about" aria-labelledby="about-title">
          <div>
            <h2 className="title" id="about-title">
              About
            </h2>
            {site.about.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
          <div>
            <h3>Skills</h3>
            <ul>
              {site.skills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </div>
          <Blocks />
        </section>

        <footer className="contact" id="contact">
          <h2>
            Ready to discuss <span>your project?</span>
          </h2>
          <Module />
          {hasContact ? <ContactLinks /> : <p>[Add your email, CV and social links]</p>}
        </footer>
      </main>
    </div>
  )
}

export default App
