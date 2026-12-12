import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const labels = new Set(['PLAY', 'INSPECT', 'SCREEN', 'VIEW', 'REEL', 'COPY', 'OPEN', 'CLOSE', 'DRAG', 'ORBIT', 'REP', 'SOUND', 'FILTER', 'NOTE'])
const frequency = 29
const RING_POOL_SIZE = 4
const EASE_OUT_EXPO = 'cubic-bezier(0.22, 1, 0.36, 1)'

const CURSOR_HIDE_CSS = `
html[data-custom-cursor='true'],
html[data-custom-cursor='true'] *,
html[data-custom-cursor='true'] *::before,
html[data-custom-cursor='true'] *::after {
  cursor: none !important;
}
html[data-custom-cursor='true'] :is(input, textarea, select, [contenteditable]:not([contenteditable='false'])) {
  cursor: text !important;
}
`

type Surface = 'paper' | 'dark' | 'stage'

function detectSurface(target: Element | null): Surface {
  if ((window as { __theatreCinema?: boolean }).__theatreCinema) return 'dark'
  if (!target) return 'paper'
  if (target.closest('.theatre-room, .panel-dark, .panel-night')) return 'dark'
  if (target.closest('[data-motiontrack-stage]')) return 'stage'
  return 'paper'
}

export function CustomCursor({ paused = false }: { paused?: boolean }) {
  const tipRef = useRef<HTMLDivElement>(null)
  const haloRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const poolRef = useRef<HTMLDivElement>(null)
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    const pointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setEnabled(pointer.matches && !motion.matches)

    update()
    pointer.addEventListener('change', update)
    motion.addEventListener('change', update)
    return () => {
      pointer.removeEventListener('change', update)
      motion.removeEventListener('change', update)
    }
  }, [])

  useLayoutEffect(() => {
    const tip = tipRef.current
    const halo = haloRef.current
    const labelElement = labelRef.current
    const pool = poolRef.current
    if (!enabled || !tip || !halo || !labelElement || !pool || paused) {
      delete document.documentElement.dataset.customCursor
      return
    }

    // Inject scoped cursor-hide rule once so the native OS arrow stays hidden only while
    // our custom cursor is actively visible and outside text fields / top-layer dialogs.
    let styleEl = document.getElementById('editorial-cursor-style') as HTMLStyleElement | null
    if (!styleEl) {
      styleEl = document.createElement('style')
      styleEl.id = 'editorial-cursor-style'
      styleEl.textContent = CURSOR_HIDE_CSS
      document.head.append(styleEl)
    }

    const rings = Array.from(pool.children) as HTMLDivElement[]
    let ringIndex = 0
    let frame = 0
    let previousTime = 0
    let x = 0
    let y = 0
    let targetX = 0
    let targetY = 0
    let velocityX = 0
    let velocityY = 0
    let width = window.innerWidth
    let height = window.innerHeight
    let visible = false
    let mode = ''
    let caption = ''
    let surface: Surface = 'paper'
    let onText = false

    // Keep the native cursor suppressed continuously while the custom cursor is enabled and
    // unpaused. The OS automatically restores the arrow outside the browser viewport, whereas
    // toggling this root attribute on transient pointerout/hover events causes both native-cursor
    // flashes during fast sweeps and unnecessary full-document style recalculations.
    document.documentElement.dataset.customCursor = 'true'

    function follow(time: number) {
      frame = 0
      const dt = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 1 / 60
      const decay = Math.exp(-frequency * dt)
      const offsetX = x - targetX
      const offsetY = y - targetY
      const rateX = velocityX + frequency * offsetX
      const rateY = velocityY + frequency * offsetY

      x = targetX + (offsetX + rateX * dt) * decay
      y = targetY + (offsetY + rateY * dt) * decay
      velocityX = (velocityX - frequency * rateX * dt) * decay
      velocityY = (velocityY - frequency * rateY * dt) * decay

      const settled = Math.hypot(targetX - x, targetY - y) <= 0.2
        && Math.hypot(velocityX, velocityY) <= frequency * 0.2
      if (settled) {
        x = targetX
        y = targetY
        velocityX = 0
        velocityY = 0
        previousTime = 0
      } else {
        previousTime = time
        frame = requestAnimationFrame(follow)
      }

      halo!.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
    }

    function hide(restoreNative = false) {
      cancelAnimationFrame(frame)
      frame = 0
      previousTime = 0
      velocityX = 0
      velocityY = 0
      release()
      if (visible) {
        visible = false
        tip!.dataset.visible = 'false'
        halo!.dataset.visible = 'false'
      }
      if (restoreNative) {
        delete document.documentElement.dataset.customCursor
      }
    }

    function spawnClickRing(clientX: number, clientY: number, currentSurface: Surface, interactive: boolean) {
      const node = rings[ringIndex]
      if (!node) return
      ringIndex = (ringIndex + 1) % rings.length

      // Resolve crisp theme-matched ring color:
      // - Theatre / dark cinema panels -> warm projector brass
      // - Interactive controls on paper -> editorial vermilion
      // - 3D MotionTrack stage or blank paper -> crisp architectural ink
      let color = 'var(--ink)'
      if (currentSurface === 'dark') {
        color = interactive ? '#d4a359' : 'rgb(241 237 230 / 0.55)'
      } else if (currentSurface === 'stage') {
        color = interactive ? 'var(--accent)' : 'var(--ink)'
      } else if (interactive) {
        color = 'var(--accent)'
      }

      node.style.left = `${clientX}px`
      node.style.top = `${clientY}px`
      node.style.color = color
      node.dataset.ticks = interactive ? 'true' : 'false'

      // Cancel any prior run on this pooled slot and fire a pure GPU transform/opacity pulse.
      node.getAnimations().forEach(anim => anim.cancel())
      node.animate(
        [
          { transform: 'translate3d(-50%, -50%, 0) scale(0.24)', opacity: interactive ? 0.78 : 0.48 },
          { transform: 'translate3d(-50%, -50%, 0) scale(1)', opacity: 0 },
        ],
        { duration: interactive ? 440 : 360, easing: EASE_OUT_EXPO, fill: 'both' },
      )
    }

    function point(event: PointerEvent) {
      if (event.pointerType === 'touch') {
        hide(true)
        return
      }
      if (document.documentElement.dataset.customCursor !== 'true') {
        document.documentElement.dataset.customCursor = 'true'
      }
      const target = event.target instanceof Element ? event.target : null
      const nextOnText = Boolean(target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))
      const nextSurface = detectSurface(target)
      const context = target?.closest('[data-cursor]')?.getAttribute('data-cursor')?.trim().toUpperCase() ?? ''
      const label = labels.has(context) ? context : ''
      const interactive = Boolean(label || target?.closest('a, button, [role="button"], label'))
      const nextMode = label ? 'label' : interactive ? 'ring' : 'dot'
      const pillWidth = 24 + label.length * 8

      // Layer 1: instant 0ms precision tip tracks exact pointer position.
      tip!.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`

      if (nextOnText !== onText) {
        onText = nextOnText
        tip!.dataset.visible = visible && !onText ? 'true' : 'false'
        halo!.dataset.visible = visible && !onText ? 'true' : 'false'
      }

      if (nextSurface !== surface) {
        surface = nextSurface
        tip!.dataset.surface = surface
        halo!.dataset.surface = surface
      }

      if (nextMode !== mode || label !== caption) {
        mode = nextMode
        caption = label
        tip!.dataset.mode = mode
        halo!.dataset.mode = mode
        labelElement!.textContent = caption
        if (label) halo!.style.setProperty('--cursor-width', `${pillWidth}px`)
      }

      // Layer 2: silky spring halo / contextual pill trails slightly for editorial weight.
      const halfWidth = pillWidth / 2 + 6
      const nextX = label ? Math.max(halfWidth, Math.min(width - halfWidth, event.clientX)) : event.clientX
      const nextY = label ? event.clientY + (event.clientY > height - 46 ? -26 : 26) : event.clientY
      if (!visible) {
        visible = true
        x = nextX
        y = nextY
        halo!.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
        tip!.dataset.visible = onText ? 'false' : 'true'
        halo!.dataset.visible = onText ? 'false' : 'true'
      } else if (targetX === nextX && targetY === nextY) {
        return
      }
      targetX = nextX
      targetY = nextY
      if (!frame) frame = requestAnimationFrame(follow)
    }

    function leaveDocument() {
      hide(false)
    }

    function press(event: PointerEvent) {
      if (!event.isPrimary || event.pointerType === 'touch' || event.button !== 0) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return

      tip!.dataset.pressed = 'true'
      halo!.dataset.pressed = 'true'
      const currentSurface = detectSurface(target)
      const interactive = Boolean(target?.closest('a, button, [role="button"], [data-cursor]'))
      spawnClickRing(event.clientX, event.clientY, currentSurface, interactive)
      queueMicrotask(() => { if (halo!.dataset.pressed === 'true') point(event) })
    }

    function release() {
      delete tip!.dataset.pressed
      delete halo!.dataset.pressed
    }

    function lift(event: PointerEvent) {
      release()
      if (event.pointerType !== 'touch') {
        queueMicrotask(() => { if (visible) point(event) })
      }
    }

    function resize() {
      width = window.innerWidth
      height = window.innerHeight
    }

    function handleBlurOrHide() {
      hide(false)
    }

    window.addEventListener('pointerover', point, { passive: true })
    window.addEventListener('pointermove', point, { passive: true })
    document.documentElement.addEventListener('mouseleave', leaveDocument, { passive: true })
    window.addEventListener('pointerdown', press, { passive: true })
    window.addEventListener('pointerup', lift, { passive: true })
    window.addEventListener('pointercancel', release, { passive: true })
    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('blur', handleBlurOrHide)
    document.addEventListener('visibilitychange', handleBlurOrHide)
    return () => {
      hide(true)
      window.removeEventListener('pointerover', point)
      window.removeEventListener('pointermove', point)
      document.documentElement.removeEventListener('mouseleave', leaveDocument)
      window.removeEventListener('pointerdown', press)
      window.removeEventListener('pointerup', lift)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('resize', resize)
      window.removeEventListener('blur', handleBlurOrHide)
      document.removeEventListener('visibilitychange', handleBlurOrHide)
    }
  }, [enabled, paused])

  if (!enabled) return null
  return (
    <>
      {/* Pooled letterpress registration rings / Leica aperture click pulses (pure GPU transform + opacity) */}
      <div ref={poolRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[99] overflow-hidden motion-reduce:hidden">
        {Array.from({ length: RING_POOL_SIZE }, (_, idx) => (
          <div
            key={idx}
            data-ticks="false"
            className="group/ring fixed top-0 left-0 size-11 rounded-full border border-current opacity-0 will-change-[transform,opacity]"
          >
            {/* Subtle 4-point letterpress crop ticks visible only on interactive clicks */}
            <span className="absolute -top-1.5 left-1/2 h-1 w-px -translate-x-1/2 bg-current opacity-0 group-data-[ticks=true]/ring:opacity-80" />
            <span className="absolute -bottom-1.5 left-1/2 h-1 w-px -translate-x-1/2 bg-current opacity-0 group-data-[ticks=true]/ring:opacity-80" />
            <span className="absolute top-1/2 -left-1.5 h-px w-1 -translate-y-1/2 bg-current opacity-0 group-data-[ticks=true]/ring:opacity-80" />
            <span className="absolute top-1/2 -right-1.5 h-px w-1 -translate-y-1/2 bg-current opacity-0 group-data-[ticks=true]/ring:opacity-80" />
          </div>
        ))}
      </div>

      {/* Layer 1: Zero-latency precision ink tip so replacing the OS arrow feels razor-direct */}
      <div
        ref={tipRef}
        aria-hidden="true"
        data-surface="paper"
        className="group/tip pointer-events-none fixed top-0 left-0 z-[101] -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity duration-150 will-change-transform motion-reduce:hidden data-[visible=true]:opacity-100"
      >
        <span className="block size-[6px] rounded-full bg-[var(--ink)] transition-[transform,background-color,opacity] duration-150 group-data-[surface=dark]/tip:bg-[#f1ede6] group-data-[mode=ring]/tip:scale-[0.75] group-data-[mode=ring]/tip:bg-[var(--accent)] group-data-[surface=dark]/tip:group-data-[mode=ring]/tip:bg-[#d4a359] group-data-[mode=label]/tip:scale-[0.8] group-data-[pressed=true]/tip:scale-[1.45]" />
      </div>

      {/* Layer 2: Critically damped editorial halo & contextual action pill */}
      <div
        ref={haloRef}
        aria-hidden="true"
        data-surface="paper"
        className="group/halo pointer-events-none fixed top-0 left-0 z-[100] -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity duration-150 will-change-transform motion-reduce:hidden data-[visible=true]:opacity-100"
      >
        <span
          ref={labelRef}
          className="flex size-[24px] items-center justify-center overflow-hidden rounded-full border border-[color-mix(in_srgb,var(--ink)_26%,transparent)] bg-transparent font-mono text-[10px] leading-none tracking-[0.14em] whitespace-nowrap text-[var(--paper)] uppercase transition-[width,height,transform,background-color,border-color,color] duration-150 group-data-[surface=dark]/halo:border-[rgb(241_237_230/0.34)] group-data-[mode=ring]/halo:size-8 group-data-[mode=ring]/halo:border-[var(--accent)] group-data-[surface=dark]/halo:group-data-[mode=ring]/halo:border-[#d4a359] group-data-[mode=label]/halo:h-7 group-data-[mode=label]/halo:w-[var(--cursor-width)] group-data-[mode=label]/halo:border-transparent group-data-[mode=label]/halo:bg-[var(--ink)] group-data-[mode=label]/halo:text-[var(--paper)] group-data-[surface=dark]/halo:group-data-[mode=label]/halo:border-[rgb(212_163_89/0.45)] group-data-[surface=dark]/halo:group-data-[mode=label]/halo:bg-[#191714] group-data-[surface=dark]/halo:group-data-[mode=label]/halo:text-[#f1ede6] group-data-[pressed=true]/halo:scale-[0.82]"
        />
      </div>
    </>
  )
}

export default CustomCursor
