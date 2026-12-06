import { useEffect, useState } from 'react'
import { prefersReducedMotion, useInView } from '../hooks'

type Props = { value: number; pad?: number; ready?: boolean }

/** Counts from 0 to value once visible (and ready). Screen readers get the final value. */
export function CountUp({ value, pad = 2, ready = true }: Props) {
  const [ref, inView] = useInView<HTMLSpanElement>()
  const [shown, setShown] = useState(0)
  const [reduced] = useState(prefersReducedMotion)

  useEffect(() => {
    if (!inView || !ready || reduced) return
    const duration = 900
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      setShown(Math.round(value * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [inView, ready, reduced, value])

  return (
    <span ref={ref} className="count">
      <span aria-hidden="true">{String(reduced ? value : shown).padStart(pad, '0')}</span>
      <span className="sr-only">{value}</span>
    </span>
  )
}
