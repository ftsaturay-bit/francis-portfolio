import type { Project } from '../content'
import { Arrow } from './Art'

type Props = { project: Project; featured?: boolean }

export function ProjectCard({ project, featured = false }: Props) {
  const { name, category, summary, image, href, stats } = project
  return (
    <article className={featured ? 'card card--featured' : 'card'}>
      <div className="tags">
        {featured && <span className="tag tag--accent">Featured</span>}
        <span className="tag">{category}</span>
      </div>
      <div className="card__face">
        {image ? (
          <img src={image} alt="" />
        ) : (
          <div className="card__image" aria-hidden="true">
            Image
          </div>
        )}
        <div className="card__text">
          <h3>{name}</h3>
          {featured && <p>{summary}</p>}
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
        {href ? (
          <a className="card__go" href={href} aria-label={`View ${name}`}>
            <Arrow />
          </a>
        ) : (
          <span className="card__go" aria-hidden="true">
            <Arrow />
          </span>
        )}
      </div>
    </article>
  )
}
