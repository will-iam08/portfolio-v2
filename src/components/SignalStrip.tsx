import { useEffect, useRef, useState } from 'react'
import type { Locale, Theme } from '../types/portfolio'

const modes = [
  { key: 'SIGNAL', zh: '信号' },
  { key: 'PACKET', zh: '数据包' },
  { key: 'IMU', zh: '惯导' },
] as const

type SignalStripProps = { theme: Theme; locale: Locale; className?: string }

export function SignalStrip({ theme, locale, className = '' }: SignalStripProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const phase = useRef(0)
  const [mode, setMode] = useState<(typeof modes)[number]['key']>('SIGNAL')
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const zh = locale === 'zh'

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    let width = 0
    let height = 0
    let frame = 0
    let lastTime = 0
    let lastScroll = window.scrollY
    let velocity = 0
    let targetX = 0
    let targetY = 0
    let shiftX = 0
    let shiftY = 0
    let visible = false
    const running = !paused && !reduced
    const dark = theme === 'dark'
    const colors = dark ? ['#77d9e5', '#a3b5c2', '#c7ad80'] : ['#176775', '#526478', '#95641f']

    function draw() {
      if (!context) return
      context.clearRect(0, 0, width, height)
      context.beginPath()
      context.strokeStyle = dark ? '#ffffff17' : '#15263319'
      context.lineWidth = 1
      for (let x = 0.5; x < width; x += 24) {
        context.moveTo(x, 0)
        context.lineTo(x, height)
      }
      for (let y = 11.5; y < height; y += 16) {
        context.moveTo(0, y)
        context.lineTo(width, y)
      }
      context.stroke()

      const traces = mode === 'IMU' ? 3 : 1
      for (let trace = 0; trace < traces; trace++) {
        context.beginPath()
        context.strokeStyle = colors[trace]
        context.lineWidth = trace === 0 ? 1.5 : 1
        const offset = phase.current + shiftX + trace * 1.75
        const step = mode === 'PACKET' ? 6 : 2

        for (let x = 0; x <= width + step; x += step) {
          const wave = x * 0.024 + offset
          const amplitude = 1 + Math.abs(velocity) * 0.28
          let sample: number
          if (mode === 'PACKET') {
            const slot = Math.floor(x / 6 + offset * 2)
            sample = slot % 19 < 8 && (slot % 7 < 3 || slot % 7 > 4) ? -15 : 13
          } else if (mode === 'IMU') {
            sample = (trace - 1) * 16 + Math.sin(wave * 0.62) * (5 + trace * 2) * amplitude
          } else {
            sample = (Math.sin(wave) * 12 + Math.sin(wave * 2.08) * 5 + Math.sin(wave * 4.2) * 2) * amplitude
          }

          const y = height / 2 + sample + shiftY * 5
          if (x === 0) context.moveTo(x, y)
          else context.lineTo(x, y)
          if (mode === 'PACKET') context.lineTo(x + step, y)
        }
        context.stroke()
      }
    }

    function tick(time: number) {
      const delta = lastTime ? Math.min(time - lastTime, 40) : 16
      lastTime = time
      const scroll = window.scrollY
      const speed = Math.max(-1.5, Math.min(1.5, (scroll - lastScroll) / delta))
      lastScroll = scroll
      velocity += (speed - velocity) * 0.12
      shiftX += (targetX - shiftX) * 0.08
      shiftY += (targetY - shiftY) * 0.08
      phase.current += delta * (0.0015 + Math.abs(velocity) * 0.001)
      draw()
      frame = requestAnimationFrame(tick)
    }

    function resize() {
      if (!canvas || !context) return
      width = canvas.clientWidth
      height = canvas.clientHeight
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      draw()
    }

    function point(event: PointerEvent) {
      const rect = canvas?.getBoundingClientRect()
      if (!rect?.width || !rect.height) return
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2
    }

    function resetPointer() {
      targetX = 0
      targetY = 0
    }

    resize()
    const size = new ResizeObserver(resize)
    size.observe(canvas)
    const visibility = new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return
      visible = entry.isIntersecting
      cancelAnimationFrame(frame)
      if (running && visible) {
        lastTime = 0
        lastScroll = window.scrollY
        frame = requestAnimationFrame(tick)
      }
    })
    visibility.observe(canvas)
    if (running) {
      canvas.addEventListener('pointermove', point)
      canvas.addEventListener('pointerleave', resetPointer)
    }

    return () => {
      size.disconnect()
      visibility.disconnect()
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointermove', point)
      canvas.removeEventListener('pointerleave', resetPointer)
    }
  }, [theme, mode, paused, reduced])

  const status = reduced
    ? (zh ? '静态显示' : 'Reduced motion')
    : paused ? (zh ? '已暂停' : 'Paused') : (zh ? '模拟信号' : 'Simulated signal')

  return (
    <div className={`border-y border-hairline ${className}`}>
      <div className="flex flex-wrap items-center gap-2 py-2 font-mono text-[0.7rem]">
        <div role="group" aria-label={zh ? '遥测模式' : 'Telemetry mode'} className="flex flex-wrap gap-1.5">
          {modes.map(item => (
            <button
              key={item.key}
              type="button"
              aria-pressed={mode === item.key}
              className="min-h-8 rounded-full border border-hairline px-2.5 py-1 text-muted hover:border-ink/40 hover:text-ink aria-pressed:border-accent-fg aria-pressed:bg-accent/10 aria-pressed:text-accent-fg"
              onClick={() => setMode(item.key)}
            >
              {zh ? item.zh : item.key}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={reduced}
          className="ml-auto min-h-8 px-1.5 py-1 text-muted enabled:hover:text-ink enabled:hover:underline"
          onClick={() => setPaused(current => !current)}
        >
          {paused ? (zh ? '继续' : 'Resume') : (zh ? '暂停' : 'Pause')}
        </button>
        <span role="status" className="whitespace-nowrap text-muted">{status}</span>
      </div>
      <canvas ref={canvasRef} className="block h-[88px] w-full" aria-hidden="true" />
    </div>
  )
}

export default SignalStrip
