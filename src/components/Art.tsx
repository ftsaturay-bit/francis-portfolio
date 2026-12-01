// Headline glyphs: modular strokes on a 60x80 cell, chamfered corners, stencil gaps.
const GLYPHS: Record<string, string> = {
  P: 'M9 80V30 M9 18V9H43L51 17V38L43 46H22',
  O: 'M9 30V17L17 9H43L51 17V63L43 71H17L9 63V42',
  R: 'M9 80V30 M9 18V9H43L51 17V31L43 39H22 M51 80V54',
  T: 'M0 9H60 M30 22V80',
  _: 'M4 71H56',
  F: 'M60 9H17L9 17V80 M22 42H50',
  L: 'M9 0V63L17 71H60',
  I: 'M30 0V80',
  A: 'M9 80V58 M9 46V17L17 9H43L51 17V80 M22 50H42',
  N: 'M9 80V30 M9 18V9H43L51 17V80',
  C: 'M60 9H17L9 17V36 M9 48V63L17 71H60',
  S: 'M60 9H17L9 17V32L17 40H43L51 48V63L43 71H0',
}

export function Wordmark({ text }: { text: string }) {
  const advance = 74
  return (
    <svg className="wordmark" viewBox={`0 0 ${text.length * advance - 14} 80`} aria-hidden="true">
      {[...text].map((char, i) => (
        <path key={i} d={GLYPHS[char]} transform={`translate(${i * advance} 0)`} />
      ))}
    </svg>
  )
}

export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M8 2H24L30 8V24L24 30H8L2 24V8Z" />
      <path d="M22 10H11V23 M11 16H19" />
    </svg>
  )
}

export function Arrow() {
  return (
    <svg className="arrow" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 8H13 M9 4L13 8L9 12" />
    </svg>
  )
}

const CUBE = 'M0 12L20 0L40 12L20 24Z M0 12L20 24V48L0 36Z M40 12V36L20 48V24Z'

/** Isometric blocks for the hero tile. */
export function Blocks() {
  return (
    <svg className="blocks" viewBox="0 0 120 100" aria-hidden="true">
      <path d={CUBE} transform="translate(40 8)" />
      <path d={CUBE} transform="translate(20 44)" />
      <path d={CUBE} transform="translate(60 44)" />
    </svg>
  )
}

/** Faint modular outline for the contact strip. */
export function Module() {
  return (
    <svg className="module" viewBox="0 0 160 100" aria-hidden="true">
      <path d="M8 36H48V8H92V36H152V64H92V92H48V64H8Z M60 40H80V60H60Z" />
    </svg>
  )
}
