import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import Lenis from 'lenis'

export function useSmoothScroll(locked: boolean) {
  const lenis = useRef<Lenis | null>(null)
  const lockedRef = useRef(locked)

  useLayoutEffect(() => {
    lockedRef.current = locked
    document.documentElement.toggleAttribute('data-scroll-locked', locked)
    if (locked) lenis.current?.stop()
    else lenis.current?.start()
    return () => document.documentElement.removeAttribute('data-scroll-locked')
  }, [locked])

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')

    function update() {
      lenis.current?.destroy()
      lenis.current = preference.matches ? null : new Lenis({ autoRaf: true, duration: 0.95 })
      if (lockedRef.current) lenis.current?.stop()
    }

    update()
    preference.addEventListener('change', update)
    return () => {
      preference.removeEventListener('change', update)
      lenis.current?.destroy()
      lenis.current = null
    }
  }, [])

  return useCallback((target: HTMLElement | number) => {
    if (lenis.current) lenis.current.scrollTo(target)
    else if (typeof target === 'number') window.scrollTo({ top: target, behavior: 'instant' })
    else target.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])
}
