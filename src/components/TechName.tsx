import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../hooks'

/*
 * The hero name, with an interactive canvas drawn over it. Adapted from ReactBits' TechText:
 * the letter under the cursor turns into a dashed outline inside a selection frame (with specks
 * and a size label), letters can be dragged and spring back, a click kicks a wave through them,
 * and when the cursor is away the selection sweeps along the word by itself.
 *
 * The real text stays in the DOM: the splash animates it, it sets the layout, and screen readers
 * read it. Once `active` turns true the canvas takes over drawing and the text turns transparent.
 * Each letter is placed where the browser put it (measured with a Range), so the swap is seamless.
 */

type Box = { x1: number; y1: number; x2: number; y2: number }
type Art = { image: HTMLCanvasElement; left: number; top: number }
type Shape = { char: string; x: number; baseline: number; box: Box }
type Glyph = Shape & {
  offset: { x: number; y: number }
  velocity: { x: number; y: number }
  outline: number
  fill: Art
  dashes: Art
}
type Kick = { index: number; at: number; velocity: number }

const DASH = 4
const DASH_GAP = 2
const STROKE = 1.5
const SPECKS = 15
const BOUNCE = 0.4
const SPEED = 1
/** Idle sweep pace: 1 is TechText's default (one pass along the word takes about 7s). */
const SWEEP_SPEED = 0.5
const SPRING = 320
const KICK_DECAY = 0.62
const LABEL_FONT = "10px 'JetBrains Mono', ui-monospace, monospace"

const approach = (current: number, target: number, dt: number, seconds: number) =>
  current + (target - current) * (1 - Math.exp(-dt / seconds))

const noise = (...values: number[]) => {
  let h = 2166136261
  for (const value of values) {
    h = Math.imul(h ^ (value | 0), 16777619)
    h ^= h >>> 13
    h = Math.imul(h, 0x5bd1e995)
    h ^= h >>> 15
  }
  return (h >>> 0) / 4294967296
}

const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0')

export function TechName({ text, active }: { text: string; active: boolean }) {
  const maskRef = useRef<HTMLSpanElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const mask = maskRef.current
    const node = textRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    const heading = mask?.parentElement
    if (!active || !mask || !node || !canvas || !ctx || !heading) return
    const area = heading.closest('section') ?? heading

    const reduced = prefersReducedMotion()
    let dpr = 1
    let width = 1
    let height = 1
    let glyphs: Glyph[] = []
    const word = { left: 0, right: 0, top: 0, bottom: 0, size: 100 }
    let ink = '#111'
    let accent = '#e8622c'
    let raf = 0
    let last = performance.now()
    let visible = true
    let alive = true
    let dirty = true
    let drawn = false
    let clock = 0
    let pulse = 0
    let placed = false
    let dragging = -1
    let cursor = ''
    /** Type guides: cap height, x-height and baseline, from the text edge to the end of the "_". */
    let guides = { x1: 0, x2: 0, cap: 0, xHeight: 0, baseline: 0 }
    let guideAlpha = 0
    const kicks: Kick[] = []
    const press = { x: 0, y: 0, time: 0, index: -1 }
    const pointer = { x: 0, y: 0, inside: false }
    const grab = { x: 0, y: 0 }
    const lens = { x: 0, y: 0 }
    const frame = { x1: 0, y1: 0, x2: 0, y2: 0, alpha: 0, index: -1 }

    /** Pre-renders one letter, filled or as a dashed outline, at device resolution. */
    const sprite = (font: string, glyph: Shape, stroke: boolean): Art => {
      const pad = Math.ceil(STROKE * 2 + 4)
      const left = glyph.box.x1 - pad
      const top = glyph.box.y1 - pad
      const image = document.createElement('canvas')
      image.width = Math.max(1, Math.ceil((glyph.box.x2 - glyph.box.x1 + pad * 2) * dpr))
      image.height = Math.max(1, Math.ceil((glyph.box.y2 - glyph.box.y1 + pad * 2) * dpr))
      const c = image.getContext('2d')
      if (!c) return { image, left, top }
      c.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr)
      c.font = font
      c.textBaseline = 'alphabetic'
      if (stroke) {
        c.lineJoin = 'round'
        c.lineWidth = STROKE * 2
        c.strokeStyle = ink
        c.setLineDash([DASH, DASH_GAP])
        c.strokeText(glyph.char, glyph.x, glyph.baseline)
        c.setLineDash([])
        // Keep only the outer half of the stroke, so the outline sits where the letter's edge was.
        c.globalCompositeOperation = 'destination-out'
        c.fillText(glyph.char, glyph.x, glyph.baseline)
      } else {
        c.fillStyle = ink
        c.fillText(glyph.char, glyph.x, glyph.baseline)
      }
      return { image, left, top }
    }

    /** Sizes the canvas around the name and places each letter where the browser drew it. */
    const layout = () => {
      const hr = heading.getBoundingClientRect()
      const style = getComputedStyle(node)
      const size = parseFloat(style.fontSize) || 100
      const font = `${style.fontWeight} ${size}px ${style.fontFamily}`
      // The canvas spans the whole hero, so a dragged letter can travel anywhere in it.
      const ar = area.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      width = ar.width
      height = ar.height
      canvas.style.left = `${ar.left - hr.left}px`
      canvas.style.top = `${ar.top - hr.top}px`
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ink = getComputedStyle(mask).color || ink
      accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || accent

      const ox = ar.left
      const oy = ar.top
      ctx.font = font
      const ascent = ctx.measureText(text).fontBoundingBoxAscent
      const textNode = node.firstChild
      const range = document.createRange()
      const previous = glyphs
      glyphs = []
      let at = 0
      Array.from(text).forEach((char, i) => {
        const start = at
        at += char.length
        if (!char.trim() || !textNode) return
        range.setStart(textNode, start)
        range.setEnd(textNode, at)
        const r = range.getBoundingClientRect()
        const x = r.left - ox
        const baseline = r.top - oy + ascent
        const own = ctx.measureText(char)
        const shape: Shape = {
          char,
          x,
          baseline,
          box: {
            x1: x - own.actualBoundingBoxLeft,
            y1: baseline - own.actualBoundingBoxAscent,
            x2: x + own.actualBoundingBoxRight,
            y2: baseline + own.actualBoundingBoxDescent,
          },
        }
        const kept = previous[i]
        glyphs.push({
          ...shape,
          offset: kept ? kept.offset : { x: 0, y: 0 },
          velocity: kept ? kept.velocity : { x: 0, y: 0 },
          outline: kept ? kept.outline : 0,
          fill: sprite(font, shape, false),
          dashes: sprite(font, shape, true),
        })
      })
      word.size = size
      const caret = heading.querySelector('.cursor')?.getBoundingClientRect()
      const baseline = glyphs[0]?.baseline ?? 0
      guides = {
        x1: Math.min(...glyphs.map((g) => g.x)),
        x2: caret ? caret.right - ox : word.right,
        cap: baseline - ctx.measureText('H').actualBoundingBoxAscent,
        xHeight: baseline - ctx.measureText('x').actualBoundingBoxAscent,
        baseline,
      }
      word.left = Math.min(...glyphs.map((g) => g.box.x1))
      word.right = Math.max(...glyphs.map((g) => g.box.x2))
      word.top = Math.min(...glyphs.map((g) => g.box.y1))
      word.bottom = Math.max(...glyphs.map((g) => g.box.y2))
    }

    const glyphAt = (x: number, y: number) => {
      if (y < word.top - 24 || y > word.bottom + 24) return -1
      let best = -1
      let bestDistance = Infinity
      glyphs.forEach((glyph, i) => {
        const x1 = glyph.box.x1 + glyph.offset.x
        const x2 = glyph.box.x2 + glyph.offset.x
        const d = x < x1 ? x1 - x : x > x2 ? x - x2 : 0
        if (d < bestDistance) {
          bestDistance = d
          best = i
        }
      })
      return bestDistance < 28 ? best : -1
    }

    const blit = (art: Art, dx: number, dy: number) => {
      ctx.drawImage(art.image, Math.round((art.left + dx) * dpr), Math.round((art.top + dy) * dpr))
    }

    const crisp = (value: number) => (Math.round(value * dpr) + 0.5) / dpr

    const perimeterPoint = (distance: number, w: number, h: number): [number, number, number, number] => {
      let d = ((distance % (2 * (w + h))) + 2 * (w + h)) % (2 * (w + h))
      if (d < w) return [frame.x1 + d, frame.y1, 0, -1]
      d -= w
      if (d < h) return [frame.x2, frame.y1 + d, 1, 0]
      d -= h
      if (d < w) return [frame.x2 - d, frame.y2, 0, 1]
      d -= w
      return [frame.x1, frame.y2 - d, -1, 0]
    }

    /** Little squares that blink around the selection frame, plus two dots running along it. */
    const drawSpecks = (a: number) => {
      const w = frame.x2 - frame.x1
      const h = frame.y2 - frame.y1
      if (w < 2 || h < 2) return
      const perimeter = 2 * (w + h)
      const seed = frame.index + 1
      const grid = 3
      ctx.fillStyle = accent
      ctx.strokeStyle = accent
      for (let k = 0; k < SPECKS; k++) {
        const period = 0.5 + noise(seed, k, 11) * 1.2
        const t = pulse / period + noise(seed, k, 17)
        const cycle = Math.floor(t)
        const life = t - cycle
        if (life > 0.7) continue
        const [px, py, nx, ny] = perimeterPoint(noise(seed, k, cycle) * perimeter, w, h)
        const pick = noise(seed, k, cycle, 2)
        const size = pick < 0.46 ? 2 : pick < 0.7 ? 3 : pick < 0.84 ? 5 : pick < 0.94 ? 8 : 11
        const large = size >= 8
        const out = (large ? 9 : 4) + Math.floor(noise(seed, k, cycle, 1) * 5) * grid
        const x = frame.x1 + Math.round((px + nx * out - frame.x1) / grid) * grid
        const y = frame.y1 + Math.round((py + ny * out - frame.y1) / grid) * grid
        const tone = noise(seed, k, cycle, 3)
        const blink = life < 0.06 || (life > 0.32 && life < 0.36) ? 0.35 : 1
        ctx.globalAlpha = a * (large ? 0.3 + 0.4 * tone : 0.3 + 0.6 * tone) * blink
        const left = Math.round(x - size / 2)
        const top = Math.round(y - size / 2)
        if (tone < 0.26 || (large && tone < 0.78)) {
          ctx.strokeRect(left + 0.5, top + 0.5, size, size)
          if (large && tone > 0.5) ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2)
        } else {
          ctx.fillRect(left, top, size, size)
        }
      }
      for (let j = 0; j < 2; j++) {
        const head = (pulse * 0.42 * SPEED + j * 0.5) * perimeter
        for (let i = 0; i < 4; i++) {
          const [x, y] = perimeterPoint(head - i * 6, w, h)
          const size = i === 0 ? 3 : 2
          ctx.globalAlpha = a * [0.95, 0.55, 0.32, 0.16][i]
          ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size)
        }
      }
      ctx.globalAlpha = 1
    }

    /**
     * Faint typographic guides across the name. The cap height and x-height labels sit at the right
     * end, above the "_"; the baseline label sits at the left end, under the line (the "_" is on it).
     */
    const drawGuides = (a: number) => {
      if (a < 0.005) return
      const { x1, x2 } = guides
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.strokeStyle = accent
      ctx.fillStyle = accent
      ctx.lineWidth = 1
      ctx.font = LABEL_FONT
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
      for (const [y, label, side] of [
        [guides.cap, 'cap height', 'right'],
        [guides.xHeight, 'x-height', 'right'],
        [guides.baseline, 'baseline', 'left'],
      ] as const) {
        const cy = crisp(y)
        ctx.globalAlpha = a * 0.35
        ctx.beginPath()
        ctx.moveTo(x1, cy)
        ctx.lineTo(x2, cy)
        ctx.stroke()
        ctx.globalAlpha = a * 0.8
        ctx.fillRect(Math.round(x1) - 1, Math.round(y) - 1, 3, 3)
        ctx.fillRect(Math.round(x2) - 1, Math.round(y) - 1, 3, 3)
        ctx.globalAlpha = a * 0.7
        if (side === 'right') {
          ctx.textAlign = 'right'
          ctx.textBaseline = 'bottom'
          ctx.fillText(label, Math.round(x2), Math.round(y) - 4)
        } else {
          ctx.textAlign = 'left'
          ctx.textBaseline = 'top'
          ctx.fillText(label, Math.round(x1), Math.round(y) + 5)
        }
      }
      ctx.textAlign = 'left'
      ctx.globalAlpha = 1
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }

    /** Selection frame around the focused letter, with corner handles and a size/offset label. */
    const drawFrame = () => {
      const glyph = glyphs[frame.index]
      if (!glyph || frame.alpha < 0.01) return
      const a = frame.alpha
      const x1 = crisp(frame.x1)
      const y1 = crisp(frame.y1)
      const x2 = crisp(frame.x2)
      const y2 = crisp(frame.y2)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = accent
      ctx.strokeStyle = accent
      ctx.lineWidth = 1

      const moved = Math.hypot(glyph.offset.x, glyph.offset.y)
      if (moved > 1) {
        // Tether from the letter's home to where it has been dragged.
        const hx = (glyph.box.x1 + glyph.box.x2) / 2
        const hy = (glyph.box.y1 + glyph.box.y2) / 2
        ctx.beginPath()
        ctx.moveTo(hx, hy)
        ctx.lineTo(hx + glyph.offset.x, hy + glyph.offset.y)
        ctx.setLineDash([3, 4])
        ctx.globalAlpha = 0.45 * a
        ctx.stroke()
        ctx.setLineDash([])
        ctx.globalAlpha = 0.7 * a
        ctx.fillRect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4)
      }

      ctx.globalAlpha = 0.5 * a
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1)
      ctx.globalAlpha = 0.95 * a
      for (const [cx, cy] of [
        [x1, y1],
        [x2, y1],
        [x2, y2],
        [x1, y2],
      ]) {
        ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 5, 5)
      }
      ctx.globalAlpha = 1
      drawSpecks(a)

      ctx.font = LABEL_FONT
      // The canvas would otherwise inherit the name's tight letter-spacing.
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'bottom'
      ctx.fillStyle = accent
      ctx.globalAlpha = 0.62 * a
      const label =
        moved > 1
          ? `${signed(Math.round(glyph.offset.x))}, ${signed(Math.round(-glyph.offset.y))}`
          : `${glyph.char}  ${Math.round(glyph.box.x2 - glyph.box.x1)} × ${Math.round(glyph.box.y2 - glyph.box.y1)}`
      ctx.fillText(label, Math.round(frame.x1), Math.round(frame.y1) - 7)
      ctx.globalAlpha = 1
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }

    /** A click bounces the letter up, and a weaker wave runs out to its neighbours. */
    const kick = (index: number) => {
      const strength = word.size * 11
      kicks.push({ index, at: pulse, velocity: strength })
      for (let d = 1; d < glyphs.length; d++) {
        const velocity = strength * Math.pow(KICK_DECAY, d)
        if (velocity < 30) break
        for (const j of [index - d, index + d]) {
          if (j >= 0 && j < glyphs.length) kicks.push({ index: j, at: pulse + d * 0.055, velocity })
        }
      }
      wake()
    }

    const tick = (now: number) => {
      raf = 0
      if (dirty) {
        dirty = false
        layout()
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      const damping = 2 * Math.sqrt(SPRING) * (1 - BOUNCE * 0.96)

      const sweeping = !reduced && !pointer.inside && dragging < 0
      if (sweeping) clock += dt * SWEEP_SPEED
      pulse += dt
      let targetX = pointer.x
      let targetY = pointer.y
      if (sweeping) {
        targetX = word.left + (word.right - word.left) * (0.5 - 0.5 * Math.cos(clock * 0.45))
        targetY = word.top + (word.bottom - word.top) * (0.45 + 0.1 * Math.sin(clock * 0.8))
      }
      const engaged = pointer.inside || sweeping || dragging >= 0
      if (engaged && !placed) {
        lens.x = targetX
        lens.y = targetY
      }
      if (engaged) {
        const lag = pointer.inside ? 0.05 : 0.22
        lens.x = approach(lens.x, targetX, dt, lag)
        lens.y = approach(lens.y, targetY, dt, lag)
      }
      placed = engaged

      for (let k = kicks.length - 1; k >= 0; k--) {
        if (kicks[k].at > pulse) continue
        const glyph = glyphs[kicks[k].index]
        if (glyph) glyph.velocity.y -= kicks[k].velocity
        kicks.splice(k, 1)
      }

      let moving = false
      glyphs.forEach((glyph, i) => {
        const { offset, velocity } = glyph
        if (i === dragging) {
          offset.x = approach(offset.x, pointer.x - grab.x, dt, 0.03)
          offset.y = approach(offset.y, pointer.y - grab.y, dt, 0.03)
          velocity.x = 0
          velocity.y = 0
          moving = true
          return
        }
        if (Math.abs(offset.x) < 0.05 && Math.abs(offset.y) < 0.05 && Math.hypot(velocity.x, velocity.y) < 0.5) {
          offset.x = 0
          offset.y = 0
          velocity.x = 0
          velocity.y = 0
          return
        }
        velocity.x += (-SPRING * offset.x - damping * velocity.x) * dt
        velocity.y += (-SPRING * offset.y - damping * velocity.y) * dt
        offset.x += velocity.x * dt
        offset.y += velocity.y * dt
        moving = true
      })

      const focus = dragging >= 0 ? dragging : engaged ? glyphAt(lens.x, lens.y) : -1
      if (focus >= 0) {
        const glyph = glyphs[focus]
        const bx1 = glyph.box.x1 + glyph.offset.x - 6
        const by1 = glyph.box.y1 + glyph.offset.y - 6
        const bx2 = glyph.box.x2 + glyph.offset.x + 6
        const by2 = glyph.box.y2 + glyph.offset.y + 6
        if (frame.index < 0 || frame.alpha < 0.02) {
          frame.x1 = bx1
          frame.y1 = by1
          frame.x2 = bx2
          frame.y2 = by2
        }
        const glide = focus === dragging ? 0.02 : 0.08
        frame.x1 = approach(frame.x1, bx1, dt, glide)
        frame.y1 = approach(frame.y1, by1, dt, glide)
        frame.x2 = approach(frame.x2, bx2, dt, glide)
        frame.y2 = approach(frame.y2, by2, dt, glide)
        frame.index = focus
      }
      frame.alpha = approach(frame.alpha, focus >= 0 ? 1 : 0, dt, 0.1)

      glyphs.forEach((glyph, i) => {
        const target = i === focus && i !== dragging ? 1 : 0
        glyph.outline = approach(glyph.outline, target, dt, 0.09)
        if (Math.abs(glyph.outline - target) > 0.002) moving = true
        else glyph.outline = target
      })

      // Guides rest faintly and brighten while the name is hovered or a letter is held.
      const guideTarget = pointer.inside || dragging >= 0 ? 1 : 0.5
      guideAlpha = approach(guideAlpha, guideTarget, dt, 0.18)
      if (Math.abs(guideAlpha - guideTarget) < 0.003) guideAlpha = guideTarget
      else moving = true

      const hovering = focus >= 0 && pointer.inside
      const nextCursor = dragging >= 0 ? 'grabbing' : hovering ? 'grab' : ''
      if (nextCursor !== cursor) {
        cursor = nextCursor
        mask.style.cursor = nextCursor
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      drawGuides(guideAlpha)
      // A dashed ghost stays at the home position of any letter that has been moved.
      for (const glyph of glyphs) {
        const moved = Math.hypot(glyph.offset.x, glyph.offset.y)
        if (moved > 1) {
          ctx.globalAlpha = Math.min(1, moved / 24) * 0.55
          blit(glyph.dashes, 0, 0)
        }
      }
      for (const glyph of glyphs) {
        if (glyph.outline < 0.999) {
          ctx.globalAlpha = 1 - glyph.outline
          blit(glyph.fill, glyph.offset.x, glyph.offset.y)
        }
        if (glyph.outline > 0.001) {
          ctx.globalAlpha = glyph.outline
          blit(glyph.dashes, glyph.offset.x, glyph.offset.y)
        }
      }
      ctx.globalAlpha = 1
      drawFrame()
      if (!drawn) {
        drawn = true
        heading.dataset.tech = 'on'
      }

      const settling = moving || kicks.length > 0 || (frame.alpha > 0.01 && frame.alpha < 0.99)
      if ((engaged || settling) && visible && alive) raf = requestAnimationFrame(tick)
    }

    const wake = () => {
      if (raf || !visible || !alive) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    const relayout = () => {
      dirty = true
      wake()
    }

    const locate = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      pointer.x = e.clientX - rect.left
      pointer.y = e.clientY - rect.top
    }
    const onMove = (e: PointerEvent) => {
      locate(e)
      pointer.inside = true
      wake()
    }
    const onLeave = () => {
      if (dragging >= 0) return
      pointer.inside = false
      wake()
    }
    const onDown = (e: PointerEvent) => {
      locate(e)
      pointer.inside = true
      const primary = e.pointerType !== 'mouse' || e.button === 0
      const index = primary ? glyphAt(pointer.x, pointer.y) : -1
      press.x = pointer.x
      press.y = pointer.y
      press.time = performance.now()
      press.index = index
      if (index >= 0) {
        dragging = index
        grab.x = pointer.x - glyphs[index].offset.x
        grab.y = pointer.y - glyphs[index].offset.y
        mask.setPointerCapture?.(e.pointerId)
      }
      wake()
    }
    const onUp = (e: PointerEvent) => {
      if (dragging >= 0) {
        dragging = -1
        mask.releasePointerCapture?.(e.pointerId)
        const rect = mask.getBoundingClientRect()
        pointer.inside =
          e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom
      }
      if (e.type === 'pointerup' && press.index >= 0 && !reduced && performance.now() - press.time < 450) {
        locate(e)
        if (Math.hypot(pointer.x - press.x, pointer.y - press.y) < 6) kick(press.index)
      }
      press.index = -1
      wake()
    }

    mask.addEventListener('pointermove', onMove, { passive: true })
    mask.addEventListener('pointerenter', onMove, { passive: true })
    mask.addEventListener('pointerdown', onDown, { passive: true })
    mask.addEventListener('pointerup', onUp, { passive: true })
    mask.addEventListener('pointercancel', onUp, { passive: true })
    mask.addEventListener('pointerleave', onLeave, { passive: true })
    const resizeObserver = new ResizeObserver(relayout)
    resizeObserver.observe(heading)
    resizeObserver.observe(area)
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      wake()
    })
    intersectionObserver.observe(heading)
    document.fonts?.ready.then(relayout, relayout)
    wake()

    return () => {
      alive = false
      cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      mask.removeEventListener('pointermove', onMove)
      mask.removeEventListener('pointerenter', onMove)
      mask.removeEventListener('pointerdown', onDown)
      mask.removeEventListener('pointerup', onUp)
      mask.removeEventListener('pointercancel', onUp)
      mask.removeEventListener('pointerleave', onLeave)
      mask.style.cursor = ''
      delete heading.dataset.tech
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [text, active])

  return (
    <>
      <span ref={maskRef} className="name-mask">
        <span ref={textRef} className="name-inner">
          {text}
        </span>
      </span>
      <canvas ref={canvasRef} className="tech-name" aria-hidden="true" />
    </>
  )
}
