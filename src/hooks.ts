import { useEffect, useRef, useState } from 'react'

const manila = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Manila',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

/** Current Manila time as HH:MM:SS, updated every second. */
export function useManilaTime() {
  const [time, setTime] = useState(() => manila.format(new Date()))
  useEffect(() => {
    let timer = 0
    const tick = () => {
      setTime(manila.format(new Date()))
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000))
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [])
  return time
}

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** True once the element has scrolled into view. */
export function useInView<T extends Element>() {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true)
        io.disconnect()
      }
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, inView] as const
}

/** Id of the section crossing the middle of the viewport, or '' above them all. */
export function useScrollSpy(ids: string[]) {
  const [active, setActive] = useState('')
  const key = ids.join(' ')
  useEffect(() => {
    const visible = new Set<string>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id)
          else visible.delete(e.target.id)
        }
        setActive(key.split(' ').find((id) => visible.has(id)) ?? '')
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    for (const id of key.split(' ')) {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    }
    return () => io.disconnect()
  }, [key])
  return active
}

/** localStorage that never throws (private windows, blocked storage). */
export const storage = {
  get(key: string) {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      /* storage unavailable: the setting lasts for this visit only */
    }
  },
}
