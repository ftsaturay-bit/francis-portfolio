import { Brain, Bug, CodeXml, Palette, Pencil, Sparkles, type LucideIcon } from 'lucide-react'
import { projects, site, type PillIcon, type Segment } from '../content'
import { useManilaTime } from '../hooks'
import { CountUp } from './CountUp'
import { RefinePhoto } from './RefinePhoto'
import { TechName } from './TechName'

const icons: Record<PillIcon, LucideIcon> = {
  code: CodeXml,
  palette: Palette,
  bug: Bug,
  pencil: Pencil,
  sparkles: Sparkles,
  brain: Brain,
}

/**
 * Hero paragraphs, with each pill numbered in reading order for the staggered pop-in. Punctuation
 * that follows a pill (the colon in "front-end:") is kept on the same line as it.
 */
const intro = (() => {
  let n = 0
  return site.intro.map((para) =>
    para.map((seg: Segment, i) => {
      if (typeof seg === 'string') {
        // Punctuation right after a pill is drawn with the pill instead (see `trail`).
        return typeof para[i - 1] === 'object' ? seg.replace(/^[:;,.!?]+/, '') : seg
      }
      const next = para[i + 1]
      const trail = typeof next === 'string' ? (/^[:;,.!?]+/.exec(next)?.[0] ?? '') : ''
      return { ...seg, index: n++, trail }
    }),
  )
})()

/** Social links plus email. Ones without a URL yet are shown greyed out, not as links. */
const links = [
  ...site.socials.map((s) => ({ label: s.label.toLowerCase(), href: s.href })),
  { label: 'email', href: site.email ? `mailto:${site.email}` : undefined },
]

export function Hero({ introDone }: { introDone: boolean }) {
  const time = useManilaTime()

  return (
    <section className="hero" id="top" aria-label="Introduction">
      {/* Guide along the left edge of the text column, crossing the photo frame's top and bottom lines */}
      <span className="hero__edge" aria-hidden="true">
        <span className="cross edge-cross--top" />
        <span className="cross edge-cross--bottom" />
      </span>
      <h1 className="hero__name">
        <TechName text={site.name} active={introDone} />
        <span className="cursor" aria-hidden="true">
          _
        </span>
      </h1>

      <p className="hero__label">
        {site.fullName.toUpperCase()} — {site.role.toUpperCase()}, {site.city.toUpperCase()} {site.country}
        {/* Divider under the label, crossing the text-edge line and the photo's left line */}
        <span className="label-rule" aria-hidden="true">
          <span className="cross label-cross--edge" />
          <span className="cross label-cross--photo" />
        </span>
      </p>

      <figure className="hero__photo">
        <div className="hero__frame">
          <span className="cline cline--top" aria-hidden="true" />
          <span className="cline cline--bottom" aria-hidden="true" />
          <span className="cline cline--left" aria-hidden="true" />
          <span className="cline cline--right" aria-hidden="true" />
          <span className="cross cross--tl" aria-hidden="true" />
          <span className="cross cross--tr" aria-hidden="true" />
          <span className="cross cross--bl" aria-hidden="true" />
          <span className="cross cross--br" aria-hidden="true" />
          {site.portrait ? (
            <RefinePhoto
              src={site.portrait}
              alt={`Portrait of ${site.fullName}`}
              play={introDone}
            />
          ) : (
            <div className="refine__clip photo-empty" aria-hidden="true">
              <span>[Your photo]</span>
            </div>
          )}
        </div>
        <figcaption>
          FIG. 01 — {site.name.toUpperCase()} / {site.city.toUpperCase()}, {site.country}
        </figcaption>
      </figure>

      <div className="hero__intro" data-in={introDone}>
        {intro.map((para, p) => (
          <p key={p}>
            {para.map((seg, key) => {
              if (typeof seg === 'string') return seg
              const Icon = icons[seg.icon]
              return (
                <span key={key} className="nowrap">
                  <span className="pill" data-tip={seg.tip} style={{ '--i': seg.index } as React.CSSProperties}>
                    <Icon className="pill__icon" size={17} strokeWidth={2.2} aria-hidden="true" />
                    <b>{seg.pill}</b>
                    {seg.tip && <span className="sr-only"> ({seg.tip})</span>}
                  </span>
                  {seg.trail}
                </span>
              )
            })}
          </p>
        ))}
      </div>

      <div className="hero__cta">
        <a className="button button--solid" href="#contact">
          Let’s talk
        </a>
        {site.cv ? (
          <a className="button button--ghost" href={site.cv} download>
            Download CV <span className="nudge" aria-hidden="true">↓</span>
          </a>
        ) : (
          <span className="button button--ghost is-missing" title="Add the path to your CV in content.ts">
            Download CV <span aria-hidden="true">↓</span>
          </span>
        )}
      </div>

      <ul className="hero__socials" aria-label="Links">
        {links.map((l, i) => (
          <li key={l.label}>
            {i > 0 && (
              <span className="sep" aria-hidden="true">
                /
              </span>
            )}
            {l.href ? (
              <a href={l.href} {...(l.href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noreferrer' })}>
                <span className="slide">{l.label}</span> <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <span className="is-missing" title={`Add your ${l.label} link in content.ts`}>
                {l.label} ↗
              </span>
            )}
          </li>
        ))}
      </ul>

      <p className="status">
        PROJECTS <CountUp value={projects.length} ready={introDone} /> · MNL <span className="tabular">{time}</span> ·
        status: {site.status}{' '}
        <span className="blink" aria-hidden="true">
          ▮
        </span>
      </p>
    </section>
  )
}
