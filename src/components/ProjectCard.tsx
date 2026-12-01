import type { Project } from '../content'
import { Arrow } from './Art'

type Props = { project: Project; featured?: boolean }

export function ProjectCard({ project, featured = false }: Props) {
  const { name, category, summary, image, imageAlt, href, stats } = project
  return (
    <article className={featured ? 'card card--featured' : 'card'}>
      <div className="tags">
        {featured && <span className="tag tag--accent">Featured</span>}
        <span className="tag">{category}</span>
      </div>
      <div className="card__face">
        {image ? (
          <img
            className="card__image"
            src={image}
            alt={imageAlt ?? ''}
            width={1200}
            height={750}
            loading={featured ? 'eager' : 'lazy'}
          />
        ) : (
          <div className="card__image placeholder" aria-hidden="true">
            [Project image]
          </div>
        )}
        <div className="card__text">
          <h3>{name}</h3>
          <p>{summary}</p>
        </div>
      </div>
      <div className="card__foot">
        <dl>
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
        {href && (
          <a className="card__go" href={href} aria-label={`View ${name}`}>
            <Arrow />
          </a>
        )}
      </div>
    </article>
  )
}
