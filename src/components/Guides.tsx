/**
 * The hero's three vertical guide lines (text edge, photo left, photo right), carried on through a section.
 * The parent must be `position: relative` and a `.projects`-style inline-size container (see index.css).
 */
export function Guides() {
  return (
    <div className="guides" aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <span key={n} className={`guides__line guides__line--${n}`}>
          <span className="cross" />
        </span>
      ))}
    </div>
  )
}

/** A faint full-bleed horizontal rule along the parent's top or bottom edge, with a cross on each guide. */
export function GuideRule({ at }: { at: 'top' | 'bottom' }) {
  return (
    <span className={`guide-rule guide-rule--${at}`} aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <span key={n} className={`cross guide-cross--${n}`} />
      ))}
    </span>
  )
}
