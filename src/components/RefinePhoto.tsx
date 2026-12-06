import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../hooks'

/**
 * Dither cell sizes (CSS px), coarse to fine. The photo waits at the first; each cursor drag refines
 * it one level, so four drags bring it to the fine 1px dither it rests at.
 */
const LEVELS = [16, 8, 4, 2, 1]
/** Vertical focus of the crop; matches the CSS object-position so the dither lines up with the <img>. */
const FOCUS_Y = 0.22
/** Contrast applied after auto-levels, before dithering. */
const CONTRAST = 1.15
/** Extra zoom past cover-fit, about the crop focus. Must match the <img> scale in CSS (.refine__drift img). */
const ZOOM = 1.15
/** Unsharp-mask strength applied before dithering, so eyes, glasses and edges survive it. */
const SHARPEN = 0.8
/** Which dither: error diffusion (floyd, atkinson) or an ordered 8×8 Bayer pattern. */
const PATTERN: 'floyd' | 'atkinson' | 'bayer' = 'bayer'

// Timeline (ms)
const DRAG = 950 // one drag: the selection box travels from the top-left to the bottom-right corner
const GAP = 300 // after each drag the box fades out before the next one starts
const PASSES = LEVELS.length - 1
const END = PASSES * (DRAG + GAP) // then the veil takes over

// Veil: the colour photo shows through the dither around the cursor (CSS px / ms)
const REVEAL_RADIUS = 140
const SOFTNESS = 0.6 // share of the radius that fades out at the edge
const LINGER = 1000 // how long the trail takes to close up again
const BURST = 700 // a click opens a wider hole that closes over this long

const ACCENT = '#e8622c'
const INK = '#111'
const SHEET = '#e9e9e6'
/** Dither palette, dark to light: ink, two greys between it and paper, paper. */
const TONES = [
  [17, 17, 17],
  [89, 89, 88],
  [161, 161, 159],
  [233, 233, 230],
]
const STEPS = TONES.length - 1

const loaded = new Map<string, Promise<HTMLImageElement>>()
function load(src: string) {
  let p = loaded.get(src)
  if (!p) {
    const img = new Image()
    img.src = src
    p = img.decode().then(() => img)
    loaded.set(src, p)
  }
  return p
}

/** The site's --ease curve, cubic-bezier(0.76, 0, 0.24, 1), solved for y at time x. */
function ease(x: number) {
  const [x1, y1, x2, y2] = [0.76, 0, 0.24, 1]
  const bez = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (bez(mid, x1, x2) < x) lo = mid
    else hi = mid
  }
  return bez((lo + hi) / 2, y1, y2)
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

type Built = { key: string; w: number; h: number; dpr: number; levels: HTMLCanvasElement[] }

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

/** 8×8 Bayer threshold matrix, values 0–63. */
const BAYER = (() => {
  const m = [[0]]
  let n = 1
  while (n < 8) {
    const next: number[][] = []
    for (let y = 0; y < n * 2; y++) {
      next.push([])
      for (let x = 0; x < n * 2; x++) {
        const q = [0, 2, 3, 1][(y >= n ? 2 : 0) + (x >= n ? 1 : 0)]
        next[y].push(4 * m[y % n][x % n] + q)
      }
    }
    m.splice(0, m.length, ...next)
    n *= 2
  }
  return m
})()

/** Error-diffusion kernels: [dx, dy, weight]. */
const KERNELS = {
  floyd: [
    [1, 0, 7 / 16],
    [-1, 1, 3 / 16],
    [0, 1, 5 / 16],
    [1, 1, 1 / 16],
  ],
  atkinson: [
    [1, 0, 1 / 8],
    [2, 0, 1 / 8],
    [-1, 1, 1 / 8],
    [0, 1, 1 / 8],
    [1, 1, 1 / 8],
    [0, 2, 1 / 8],
  ],
}

/** Snaps each grey value (0–255) to one of the TONES steps with the chosen PATTERN, in place. */
function quantize(lum: Float32Array, gw: number, gh: number) {
  if (PATTERN === 'bayer') {
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        const i = y * gw + x
        const v = (clamp01(lum[i] / 255) * STEPS)
        const base = Math.min(STEPS - 1, Math.floor(v))
        lum[i] = ((v - base >= (BAYER[y & 7][x & 7] + 0.5) / 64 ? base + 1 : base) / STEPS) * 255
      }
    return
  }
  const kernel = KERNELS[PATTERN]
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x
      const v = (Math.round(clamp01(lum[i] / 255) * STEPS) / STEPS) * 255
      const err = lum[i] - v
      lum[i] = v
      for (const [dx, dy, w] of kernel) {
        const nx = x + dx
        const ny = y + dy
        if (nx >= 0 && nx < gw && ny < gh) lum[ny * gw + nx] += err * w
      }
    }
}

/**
 * Cover-crops the image onto a grid of cells `cell` device px wide, stretches its tones, and
 * dithers it to the TONES palette with PATTERN. Returns a full-size canvas.
 */
function ditherLevel(img: HTMLImageElement, w: number, h: number, cell: number) {
  const gw = Math.max(1, Math.ceil(w / cell))
  const gh = Math.max(1, Math.ceil(h / cell))
  const cover = Math.max(gw / img.naturalWidth, gh / img.naturalHeight) * ZOOM
  const sw = gw / cover
  const sh = gh / cover
  const small = makeCanvas(gw, gh)
  const sc = small.getContext('2d', { willReadFrequently: true })
  const full = makeCanvas(w, h)
  const fc = full.getContext('2d')
  if (!sc || !fc) return full
  sc.imageSmoothingQuality = 'high'
  sc.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * FOCUS_Y, sw, sh, 0, 0, gw, gh)

  const data = sc.getImageData(0, 0, gw, gh)
  const px = data.data
  const lum = new Float32Array(gw * gh)
  const hist = new Uint32Array(256)
  for (let i = 0; i < lum.length; i++) {
    const l = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]
    lum[i] = l
    hist[Math.min(255, l | 0)]++
  }
  // Unsharp mask: push each cell away from the average of its 3×3 neighbourhood.
  if (SHARPEN) {
    const src = lum.slice()
    for (let y = 0; y < gh; y++)
      for (let x = 0; x < gw; x++) {
        let sum = 0
        let n = 0
        for (let j = Math.max(0, y - 1); j <= Math.min(gh - 1, y + 1); j++)
          for (let i = Math.max(0, x - 1); i <= Math.min(gw - 1, x + 1); i++) {
            sum += src[j * gw + i]
            n++
          }
        const v = src[y * gw + x]
        lum[y * gw + x] = v + SHARPEN * (v - sum / n)
      }
  }
  // Auto levels (2nd–98th percentile), then a little contrast.
  const pct = (p: number) => {
    let sum = 0
    for (let v = 0; v < 256; v++) if ((sum += hist[v]) >= lum.length * p) return v
    return 255
  }
  const lo = pct(0.02)
  const hi = Math.max(lo + 1, pct(0.98))
  for (let i = 0; i < lum.length; i++) lum[i] = (((lum[i] - lo) / (hi - lo)) * 255 - 128) * CONTRAST + 128

  quantize(lum, gw, gh)
  for (let i = 0; i < lum.length; i++) {
    const c = TONES[Math.round((lum[i] / 255) * STEPS)]
    px[i * 4] = c[0]
    px[i * 4 + 1] = c[1]
    px[i * 4 + 2] = c[2]
    px[i * 4 + 3] = 255
  }
  sc.putImageData(data, 0, 0)
  fc.imageSmoothingEnabled = false
  fc.drawImage(small, 0, 0, gw * cell, gh * cell)
  return full
}

/** One full-size dithered canvas per level, coarse to fine. */
function build(img: HTMLImageElement, cssW: number, cssH: number): Built {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = Math.max(1, Math.round(cssW * dpr))
  const h = Math.max(1, Math.round(cssH * dpr))
  const levels = LEVELS.map((size) => ditherLevel(img, w, h, Math.max(1, Math.round(size * dpr))))
  return { key: `${img.src}|${w}x${h}`, w, h, dpr, levels }
}

/** Room around the frame on the overlay canvas, so the handles, cursor and readout are never clipped. */
const PAD = 28

/**
 * Where things sit, in CSS px. The overlay spans the whole line frame (corner cross to corner cross);
 * the photo canvas is inset inside it and offset by (dx, dy) from the frame's top-left.
 */
type Geometry = { fw: number; fh: number; dx: number; dy: number }

/** Dashed selection box with corner handles, the cursor, and a readout of the pass and box size. */
function selection(ctx: CanvasRenderingContext2D, dpr: number, bw: number, bh: number, g: Geometry, pass: number) {
  ctx.save()
  ctx.translate(PAD * dpr, PAD * dpr)
  const lw = Math.max(1, Math.round(dpr))
  ctx.strokeStyle = ACCENT
  ctx.lineWidth = lw
  ctx.setLineDash([6 * dpr, 4 * dpr])
  ctx.strokeRect(0, 0, bw, bh)
  ctx.setLineDash([])
  const hs = 6 * dpr
  ctx.fillStyle = ACCENT
  for (const [x, y] of [
    [0, 0],
    [bw, 0],
    [0, bh],
    [bw, bh],
  ]) {
    ctx.fillRect(x - hs / 2, y - hs / 2, hs, hs)
  }

  // Cursor arrow riding the bottom-right corner.
  ctx.save()
  ctx.translate(bw, bh)
  ctx.scale(dpr, dpr)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0, 16)
  ctx.lineTo(4.2, 12.2)
  ctx.lineTo(7, 18.4)
  ctx.lineTo(9.6, 17.2)
  ctx.lineTo(6.9, 11.2)
  ctx.lineTo(12, 11.2)
  ctx.closePath()
  ctx.fillStyle = INK
  ctx.fill()
  ctx.strokeStyle = SHEET
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()

  // Readout beside the cursor, kept inside the frame.
  const label = `${pass}/${PASSES} · ${Math.round(bw / dpr)} × ${Math.round(bh / dpr)}`
  ctx.font = `500 ${11 * dpr}px 'JetBrains Mono', ui-monospace, monospace`
  const pad = 5 * dpr
  const tw = ctx.measureText(label).width + pad * 2
  const th = 18 * dpr
  const fw = g.fw * dpr
  const fh = g.fh * dpr
  let lx = bw + 16 * dpr
  let ly = bh + 8 * dpr
  if (lx + tw > fw) lx = bw - tw - 8 * dpr
  if (ly + th > fh) ly = bh - th - 8 * dpr
  lx = Math.max(0, lx)
  ly = Math.max(0, ly)
  ctx.fillStyle = INK
  ctx.fillRect(lx, ly, tw, th)
  ctx.fillStyle = SHEET
  ctx.textBaseline = 'middle'
  ctx.fillText(label, lx + pad, ly + th / 2 + 0.5 * dpr)
  ctx.restore()
}

/**
 * One frame of the reveal at time t (ms since it started). Each pass drags a selection box from the
 * frame's top-left cross to its bottom-right cross; where the box covers the photo, the photo refines
 * one level. Between passes the box fades out over the refined photo.
 */
function draw(photo: CanvasRenderingContext2D, overlay: CanvasRenderingContext2D, b: Built, g: Geometry, t: number) {
  const { w, h, dpr, levels } = b
  const k = Math.min(PASSES - 1, Math.floor(t / (DRAG + GAP)))
  const local = t - k * (DRAG + GAP)
  const next = levels[k + 1]
  const dragging = local < DRAG
  const p = dragging ? ease(local / DRAG) : 1

  // Box in frame coordinates (CSS px), mapped onto the photo canvas.
  const bw = g.fw * p
  const bh = g.fh * p
  photo.globalAlpha = 1
  if (dragging) {
    photo.drawImage(levels[k], 0, 0)
    const x0 = Math.max(0, Math.round(-g.dx * dpr))
    const y0 = Math.max(0, Math.round(-g.dy * dpr))
    const x1 = Math.min(w, Math.round((bw - g.dx) * dpr))
    const y1 = Math.min(h, Math.round((bh - g.dy) * dpr))
    if (x1 > x0 && y1 > y0) photo.drawImage(next, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0)
  } else {
    photo.drawImage(next, 0, 0)
  }

  overlay.clearRect(0, 0, overlay.canvas.width, overlay.canvas.height)
  const alpha = dragging ? 1 : 1 - clamp01((local - DRAG) / GAP)
  if (alpha > 0) {
    overlay.globalAlpha = alpha
    selection(overlay, dpr, Math.max(1, Math.round(bw * dpr)), Math.max(1, Math.round(bh * dpr)), g, k + 1)
    overlay.globalAlpha = 1
  }
}

type Hole = { x: number; y: number; t: number }

/**
 * The resting state: the fine dither, with the colour photo (the <img> underneath) showing through
 * a soft hole around the cursor. The trail closes up over LINGER ms; a click opens a wider burst.
 * Returns a cleanup function.
 */
function startVeil(canvas: HTMLCanvasElement, target: HTMLElement, getDither: () => HTMLCanvasElement, calm: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const trail: Hole[] = []
  const bursts: Hole[] = []
  let cursor: { x: number; y: number } | null = null
  let raf = 0
  const linger = calm ? 0 : LINGER

  const hole = (x: number, y: number, r: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(0, 0, 0, ${a})`)
    g.addColorStop(1 - SOFTNESS, `rgba(0, 0, 0, ${a})`)
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }

  const render = (now: number) => {
    raf = 0
    const scale = canvas.width / Math.max(1, canvas.getBoundingClientRect().width)
    const r = REVEAL_RADIUS * scale
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.drawImage(getDither(), 0, 0)
    ctx.globalCompositeOperation = 'destination-out'
    while (trail.length && now - trail[0].t >= linger) trail.shift()
    while (bursts.length && now - bursts[0].t >= BURST) bursts.shift()
    for (const p of trail) hole(p.x, p.y, r, 1 - (now - p.t) / linger)
    for (const b of bursts) {
      const k = (now - b.t) / BURST
      hole(b.x, b.y, r * (1 + 1.6 * ease(k)), 1 - k * k)
    }
    if (cursor) hole(cursor.x, cursor.y, r, 1)
    ctx.globalCompositeOperation = 'source-over'
    if (trail.length || bursts.length) raf = requestAnimationFrame(render)
  }
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(render)
  }

  const at = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    }
  }
  const onMove = (e: PointerEvent) => {
    const p = at(e)
    if (cursor && linger) trail.push({ ...cursor, t: performance.now() })
    cursor = p
    wake()
  }
  const onLeave = () => {
    if (cursor && linger) trail.push({ ...cursor, t: performance.now() })
    cursor = null
    wake()
  }
  const onDown = (e: PointerEvent) => {
    if (calm) return
    bursts.push({ ...at(e), t: performance.now() })
    wake()
  }
  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerleave', onLeave)
  target.addEventListener('pointerdown', onDown)
  wake()
  return () => {
    cancelAnimationFrame(raf)
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerleave', onLeave)
    target.removeEventListener('pointerdown', onDown)
  }
}

/**
 * A dithered photo revealed by box selections. Four times over, a dashed box is dragged from the
 * frame's top-left cross to its bottom-right cross and the dither inside it refines one step, from
 * coarse cells to the fine 1px dither. Then the veil takes over: the colour photo shows through around
 * the cursor. The drags play once when `play` turns true (until then the coarse dither shows); with
 * reduced motion they are skipped. Fills its positioned parent (the line frame); the photo itself is
 * inset by CSS (.refine__clip).
 */
export function RefinePhoto({
  src,
  alt,
  play,
}: {
  src: string
  alt: string
  play: boolean
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const clipRef = useRef<HTMLDivElement>(null)
  const driftRef = useRef<HTMLDivElement>(null)
  const photoRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const built = useRef<Built | null>(null)
  const [reduced] = useState(prefersReducedMotion)
  const [done, setDone] = useState(false)
  const finished = useRef(false)

  useEffect(() => {
    const wrap = wrapRef.current
    const clip = clipRef.current
    const drift = driftRef.current
    const photo = photoRef.current?.getContext('2d')
    const overlay = overlayRef.current?.getContext('2d')
    if (!wrap || !clip || !drift || !photo || !overlay) return
    let live = true
    let raf = 0
    let ro: ResizeObserver | undefined
    let stopVeil: (() => void) | undefined

    const prepare = (img: HTMLImageElement) => {
      const b = build(img, drift.clientWidth, drift.clientHeight)
      if (built.current?.key !== b.key) built.current = b
      photo.canvas.width = built.current.w
      photo.canvas.height = built.current.h
      const wr = wrap.getBoundingClientRect()
      const dr = drift.getBoundingClientRect()
      const g: Geometry = { fw: wrap.clientWidth, fh: wrap.clientHeight, dx: dr.left - wr.left, dy: dr.top - wr.top }
      overlay.canvas.width = Math.round((g.fw + PAD * 2) * built.current.dpr)
      overlay.canvas.height = Math.round((g.fh + PAD * 2) * built.current.dpr)
      return [built.current, g] as const
    }

    // Resting state: fine dither with the cursor veil; rebuilt if the frame changes size.
    const veil = (img: HTMLImageElement) => {
      prepare(img)
      const fine = () => built.current!.levels[LEVELS.length - 1]
      stopVeil = startVeil(photo.canvas, clip, fine, reduced)
      ro = new ResizeObserver(() => {
        const before = built.current?.key
        prepare(img)
        if (built.current?.key !== before) photo.drawImage(fine(), 0, 0)
      })
      ro.observe(drift)
    }

    load(src)
      .then((img) => {
        if (!live) return
        if (finished.current || reduced) {
          finished.current = true
          if (!done) setDone(true)
          veil(img)
          return
        }
        if (!play) {
          // Waiting under the splash: show the coarse dither, and keep it sized to the frame.
          const paint = () => photo.drawImage(prepare(img)[0].levels[0], 0, 0)
          paint()
          ro = new ResizeObserver(paint)
          ro.observe(drift)
          return
        }
        const [b, g] = prepare(img)
        const start = performance.now()
        const tick = (now: number) => {
          const t = now - start
          draw(photo, overlay, b, g, Math.min(t, END))
          if (t < END) raf = requestAnimationFrame(tick)
          else {
            finished.current = true
            setDone(true)
            veil(img)
          }
        }
        raf = requestAnimationFrame(tick)
      })
      .catch(() => {
        finished.current = true
        if (live) setDone(true)
      })

    return () => {
      live = false
      cancelAnimationFrame(raf)
      ro?.disconnect()
      stopVeil?.()
    }
    // `done` is only read to avoid a redundant state update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, play, reduced])

  return (
    <div ref={wrapRef} className="refine" data-done={done}>
      <div ref={clipRef} className="refine__clip">
        <div ref={driftRef} className="refine__drift">
          <img src={src} alt={alt} width={1200} height={1800} />
          <canvas ref={photoRef} aria-hidden="true" />
        </div>
      </div>
      <canvas
        ref={overlayRef}
        className="refine__overlay"
        style={{ left: -PAD, top: -PAD, width: `calc(100% + ${PAD * 2}px)`, height: `calc(100% + ${PAD * 2}px)` }}
        aria-hidden="true"
      />
    </div>
  )
}
