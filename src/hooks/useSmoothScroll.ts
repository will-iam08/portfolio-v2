import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import Lenis from 'lenis'

export function useSmoothScroll(locked = false): (target: HTMLElement | number) => void {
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
    // Only run Lenis on desktop fine-pointer devices (mouse/trackpad). Mobile touch devices
    // already have hardware-composited inertial scrolling; keeping Lenis off eliminates a
    // permanent background RAF loop and touch listener overhead on phones.
    const desktopPointer = window.matchMedia('(hover: hover) and (pointer: fine)')

    function update() {
      lenis.current?.destroy()
      lenis.current = preference.matches || !desktopPointer.matches ? null : new Lenis({
        autoRaf: true,
        lerp: 0.13,
        wheelMultiplier: 1.0,
        touchMultiplier: 1.1,
        smoothWheel: true,
        syncTouch: false,
      })
      if (lockedRef.current) lenis.current?.stop()
    }

    update()
    preference.addEventListener('change', update)
    desktopPointer.addEventListener('change', update)
    return () => {
      preference.removeEventListener('change', update)
      desktopPointer.removeEventListener('change', update)
      lenis.current?.destroy()
      lenis.current = null
    }
  }, [])

  return useCallback((target: HTMLElement | number) => {
    if (lockedRef.current) return
    if (lenis.current) lenis.current.scrollTo(target)
    else if (typeof target === 'number') window.scrollTo({ top: target, behavior: 'instant' })
    else target.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])
}
