import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const labels = new Set(['PLAY', 'INSPECT', 'SCREEN', 'VIEW', 'COPY', 'DRAG', 'OPEN'])
const frequency = 29

export function CustomCursor({ paused = false }: { paused?: boolean }) {
  const cursorRef = useRef<HTMLDivElement>(null)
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
    const element = cursorRef.current
    if (!element || paused) return
    const cursor = element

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

      cursor.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
      if (!visible) {
        visible = true
        cursor.dataset.visible = 'true'
      }
    }

    function hide() {
      cancelAnimationFrame(frame)
      frame = 0
      previousTime = 0
      velocityX = 0
      velocityY = 0
      if (visible) {
        visible = false
        cursor.dataset.visible = 'false'
      }
    }

    function point(event: PointerEvent) {
      if (event.pointerType === 'touch') {
        hide()
        return
      }
      const target = event.target instanceof Element ? event.target : null
      const context = target?.closest('[data-cursor]')?.getAttribute('data-cursor')?.trim().toUpperCase() ?? ''
      const label = labels.has(context) ? context : ''
      const nextMode = label ? 'label' : target?.closest('a, button') ? 'ring' : 'dot'
      const pillWidth = 24 + label.length * 8
      if (nextMode !== mode || label !== caption) {
        mode = nextMode
        caption = label
        cursor.dataset.mode = mode
        cursor.textContent = caption
        if (label) cursor.style.setProperty('--cursor-width', `${pillWidth}px`)
      }

      const halfWidth = pillWidth / 2 + 4
      const nextX = label ? Math.max(halfWidth, Math.min(width - halfWidth, event.clientX)) : event.clientX
      const nextY = label ? event.clientY + (event.clientY > height - 42 ? -24 : 24) : event.clientY
      if (visible && targetX === nextX && targetY === nextY) return
      targetX = nextX
      targetY = nextY
      if (!visible) {
        x = targetX
        y = targetY
      }
      if (!frame) frame = requestAnimationFrame(follow)
    }

    function leave(event: PointerEvent) {
      if (!event.relatedTarget) hide()
    }

    function resize() {
      width = window.innerWidth
      height = window.innerHeight
    }

    window.addEventListener('pointerover', point, { passive: true })
    window.addEventListener('pointermove', point, { passive: true })
    window.addEventListener('pointerout', leave, { passive: true })
    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('blur', hide)
    document.addEventListener('visibilitychange', hide)
    return () => {
      hide()
      window.removeEventListener('pointerover', point)
      window.removeEventListener('pointermove', point)
      window.removeEventListener('pointerout', leave)
      window.removeEventListener('resize', resize)
      window.removeEventListener('blur', hide)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [enabled, paused])

  if (!enabled) return null
  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[100] flex size-2 -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full border border-transparent bg-[var(--ink)] font-mono text-[10px] leading-none tracking-[0.14em] whitespace-nowrap text-[var(--paper)] uppercase opacity-0 transition-[width,height,opacity,background-color,border-color] duration-150 will-change-transform motion-reduce:hidden data-[visible=true]:opacity-100 data-[mode=ring]:size-7 data-[mode=ring]:border-[var(--accent)] data-[mode=ring]:bg-transparent data-[mode=label]:h-7 data-[mode=label]:w-[var(--cursor-width)]"
    />
  )
}

export default CustomCursor
