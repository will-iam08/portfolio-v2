import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import type { Locale, Theme } from '../types/portfolio'

const modes = [
  { key: 'SIGNAL', zh: '信号' },
  { key: 'PACKET', zh: '数据包' },
  { key: 'IMU', zh: '惯导' },
] as const

const ink = {
  dark: {
    grid: '#a4d8f420', guide: '#9ecfec58', primary: '#76e8f5', bright: '#d4fcff',
    secondary: '#b5b6ff', marker: '#f0d6a2', glow: '#35cffa',
  },
  light: {
    grid: '#37638420', guide: '#46789661', primary: '#097089', bright: '#094f66',
    secondary: '#6558b7', marker: '#a25d19', glow: '#2298bd',
  },
} satisfies Record<Theme, Record<string, string>>

type SignalStripProps = { theme: Theme; locale: Locale; className?: string; paused?: boolean }
type Palette = (typeof ink)[Theme]
type Plot = { left: number; right: number; top: number; bottom: number; center: number }
type Pulse = { x: number; y: number; at: number }
type Telemetry = { time: number; x: number; y: number; hover: number; speed: number; pulses: Pulse[] }

const fullTurn = Math.PI * 2
const pulseDuration = 1.1
const unit = (n: number) => Math.max(0, Math.min(1, n))
const fraction = (n: number) => n - Math.floor(n)

function trace(ctx: CanvasRenderingContext2D, start: number, end: number, sample: (x: number) => number, step = 4) {
  ctx.beginPath()
  ctx.moveTo(start, sample(start))
  for (let x = start + step; x < end; x += step) ctx.lineTo(x, sample(x))
  ctx.lineTo(end, sample(end))
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, fullTurn)
  ctx.fill()
}

function drawSignal(ctx: CanvasRenderingContext2D, plot: Plot, state: Telemetry, colors: Palette) {
  const { left, right, top, bottom, center } = plot
  const time = state.time
  const spectrum = Math.min(145, (right - left) * 0.24)
  const end = right - spectrum - 16
  const amplitude = (bottom - top) * (0.19 + 0.05 * state.speed)
  const sample = (x: number, echo = false) => {
    const u = (x - left) / (end - left)
    const magnet = state.hover * Math.exp(-Math.pow((x - state.x) / 84, 2))
    const phase = u * (17 + state.speed * 1.4) - time * 3.7 + (echo ? 1.8 : 0)
    const warp = (x - state.x) * magnet * 0.031
    const wave = Math.sin(phase + warp) + 0.38 * Math.sin(phase * 2.13 + 1.4) + 0.12 * Math.sin(phase * 4.08)
    let disturbance = magnet * (state.y - center) * 0.35
    for (const pulse of state.pulses) {
      const age = time - pulse.at
      const distance = Math.abs(u - (pulse.x - left) / (end - left)) - age * 1.75
      disturbance += Math.sin(distance * 58) * Math.exp(-Math.pow(distance * 9, 2)) * (1 - age / pulseDuration) * 15
    }
    return center + wave * amplitude * (echo ? 0.57 : 1 + 0.36 * magnet) + disturbance
  }

  const aura = ctx.createLinearGradient(0, top, 0, bottom)
  aura.addColorStop(0, colors.glow + '70')
  aura.addColorStop(1, colors.glow + '00')
  trace(ctx, left, end, sample)
  ctx.lineTo(end, bottom)
  ctx.lineTo(left, bottom)
  ctx.closePath()
  ctx.fillStyle = aura
  ctx.fill()

  trace(ctx, left, end, x => sample(x, true))
  ctx.strokeStyle = colors.secondary
  ctx.globalAlpha = 0.68
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.globalAlpha = 1

  trace(ctx, left, end, sample)
  ctx.strokeStyle = colors.glow + '45'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.strokeStyle = colors.primary
  ctx.lineWidth = 1.9
  ctx.stroke()

  const head = left + fraction(time * 0.32 + 0.43) * (end - left)
  const tail = Math.max(left, head - 96)
  if (head > tail) {
    const comet = ctx.createLinearGradient(tail, 0, head, 0)
    comet.addColorStop(0, colors.bright + '00')
    comet.addColorStop(1, colors.bright)
    trace(ctx, tail, head, sample)
    ctx.strokeStyle = comet
    ctx.lineWidth = 2.4
    ctx.stroke()
  }
  ctx.fillStyle = colors.glow + '39'
  dot(ctx, head, sample(head), 8)
  ctx.fillStyle = colors.bright
  dot(ctx, head, sample(head), 3)

  const start = right - spectrum
  const bars = Math.max(7, Math.floor(spectrum / 7))
  const gap = spectrum / bars
  const gradient = ctx.createLinearGradient(0, top, 0, bottom)
  gradient.addColorStop(0, colors.secondary)
  gradient.addColorStop(1, colors.primary + '48')
  ctx.fillStyle = gradient
  for (let index = 0; index < bars; index++) {
    const carrier = 0.31 + 0.43 * Math.sin((index / bars) * Math.PI)
    const band = carrier * (0.58 + 0.27 * Math.sin(time * (2.1 + index * 0.14) + index) + 0.14 * Math.cos(time * 6.7 - index * 1.9))
    const height = 4 + (bottom - top - 7) * unit(band + 0.24 * state.speed)
    ctx.beginPath()
    ctx.roundRect(start + index * gap, bottom - height, Math.max(2, gap - 3), height, 1.5)
    ctx.fill()
  }
}

function drawPackets(ctx: CanvasRenderingContext2D, plot: Plot, state: Telemetry, colors: Palette) {
  const { left, right, top, bottom, center } = plot
  const busEnd = right - Math.min(128, (right - left) * 0.19) - 16
  const span = busEnd - left
  const laneSpacing = (bottom - top) * 0.25
  const cursor = unit((state.x - left) / span)
  const time = state.time
  const laneY = (x: number, lane: number) => {
    const u = (x - left) / span
    const jog = unit((u - 0.18) * 12) - unit((u - 0.69) * 12)
    const route = state.hover * Math.exp(-Math.pow((u - cursor) * 5, 2))
    return center + (lane - 1) * (laneSpacing + 3 * jog) + route * (state.y - center) * (0.16 + lane * 0.075)
  }

  if (state.hover > 0.02) {
    const x = left + cursor * span
    const start = Math.max(left, x - 61)
    const end = Math.min(busEnd, x + 64)
    ctx.strokeStyle = colors.secondary
    ctx.globalAlpha = state.hover * 0.61
    ctx.lineWidth = 1
    for (const lane of [0, 2]) {
      ctx.beginPath()
      ctx.moveTo(start, laneY(start, 1))
      ctx.bezierCurveTo(x, laneY(x, 1), x, laneY(x, lane), end, laneY(end, lane))
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  function packet(u: number, lane: number, alpha: number, color: string) {
    const x = left + u * span
    const y = laneY(x, lane)
    ctx.globalAlpha = alpha * unit(Math.min(u, 1 - u) * 15)
    ctx.fillStyle = color + '55'
    ctx.beginPath()
    ctx.roundRect(x - 12, y - 4, 24, 8, 4)
    ctx.fill()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x - 8, y - 2, 16, 4, 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  for (let lane = 0; lane < 3; lane++) {
    const color = lane === 1 ? colors.secondary : colors.primary
    trace(ctx, left, busEnd, x => laneY(x, lane))
    ctx.strokeStyle = color + '28'
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.strokeStyle = color + 'a0'
    ctx.lineWidth = 1
    ctx.stroke()

    const packets = [0, 1, 2, 3].map(index => fraction(time * (0.21 + lane * 0.07 + state.speed * 0.035) + index * 0.29 + lane * 0.19))
    for (const relay of [0.09, 0.33, 0.59, 0.87]) {
      const x = left + relay * span
      const y = laneY(x, lane)
      const brightness = Math.max(...packets.map(u => 1 - unit(Math.abs(u - relay) * 24)))
      ctx.fillStyle = color + '38'
      dot(ctx, x, y, 4.2 + brightness * 2.2)
      ctx.fillStyle = brightness > 0.43 ? colors.bright : color
      dot(ctx, x, y, 1.9 + brightness * 0.9)
    }
    for (const u of packets) packet(u, lane, 0.95, color)

    for (const pulse of state.pulses) {
      const origin = Math.min(0.88, unit((pulse.x - left) / span))
      for (let index = 0; index < 3; index++) {
        const age = time - pulse.at - index * 0.073 - lane * 0.027
        if (age < 0 || age >= 1) continue
        const u = origin + age * (0.77 + lane * 0.18)
        if (u > 0 && u < 1) packet(u, lane, 1 - age, colors.marker)
      }
    }
  }

  const sparkStart = busEnd + 18
  trace(ctx, sparkStart, right, x => {
    const t = (x - sparkStart) / Math.max(1, right - sparkStart)
    const jitter = Math.sin(t * 23 - time * 4) + 0.52 * Math.sin(t * 59 + time * 2)
      + 0.19 * Math.cos(t * 133)
    return center + jitter * (5 + state.speed * 3) + Math.sin(t * 8) * 5
  }, 2)
  ctx.strokeStyle = colors.marker
  ctx.lineWidth = 1.4
  ctx.stroke()
}

function drawImu(ctx: CanvasRenderingContext2D, plot: Plot, state: Telemetry, colors: Palette) {
  const { left, right, top, bottom, center } = plot
  const time = state.time
  const centerX = (left + right) / 2
  const pulse = state.pulses.reduce((peak, current) => Math.max(peak, 1 - (time - current.at) / pulseDuration), 0)
  const yaw = time * 0.65 + 0.4 + (state.x - centerX) / (right - left) * state.hover * 1.38
  const pitch = 0.40 + Math.sin(time * 0.79) * 0.27 + (state.y - center) * state.hover * 0.013
  const sinYaw = Math.sin(yaw)
  const cosYaw = Math.cos(yaw)
  const sinPitch = Math.sin(pitch)
  const cosPitch = Math.cos(pitch)
  const radiusX = Math.min(226, (right - left) * 0.35) * (1 + 0.10 * state.speed + 0.12 * pulse)
  const radiusY = (bottom - top) * (0.33 + 0.048 * state.speed + 0.048 * pulse)

  function project(x: number, y: number, z: number) {
    const side = x * cosYaw + z * sinYaw
    const depth = z * cosYaw - x * sinYaw
    const forward = depth * cosPitch + y * sinPitch
    const lens = 3.1 / (3.1 - forward)
    return {
      x: centerX + side * radiusX * lens,
      y: center + (y * cosPitch - depth * sinPitch) * radiusY * lens,
      depth: forward,
    }
  }

  for (const tilt of [-0.72, 0.85]) {
    ctx.beginPath()
    for (let index = 0; index <= 64; index++) {
      const angle = index / 64 * fullTurn
      const r = Math.sin(angle)
      const point = project(Math.cos(angle) * 1.21, r * Math.cos(tilt), r * Math.sin(tilt))
      if (!index) ctx.moveTo(point.x, point.y)
      else ctx.lineTo(point.x, point.y)
    }
    ctx.strokeStyle = (tilt < 0 ? colors.secondary : colors.primary) + 'a0'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  const ribbon = (angle: number) => project(
    Math.sin(angle * 3 + time * 1.1),
    Math.sin(angle * 2 - time * 1.56) * 0.79,
    Math.cos(angle * 2 + time * 0.85) * 0.64 + Math.sin(angle * 5 + time * 1.2) * 0.16,
  )
  const front = new Path2D()
  const back = new Path2D()
  let previous = ribbon(0)
  for (let index = 1; index <= 108; index++) {
    const point = ribbon(index / 108 * fullTurn)
    const segment = point.depth > 0 ? front : back
    segment.moveTo(previous.x, previous.y)
    segment.lineTo(point.x, point.y)
    previous = point
  }
  ctx.strokeStyle = colors.secondary + 'ac'
  ctx.lineWidth = 1.15
  ctx.stroke(back)
  ctx.strokeStyle = colors.glow + '45'
  ctx.lineWidth = 5
  ctx.stroke(front)
  ctx.strokeStyle = colors.primary
  ctx.lineWidth = 1.85
  ctx.stroke(front)

  const tip = ribbon(time * 1.55)
  ctx.fillStyle = colors.glow + '4d'
  dot(ctx, tip.x, tip.y, 7)
  ctx.fillStyle = colors.bright
  dot(ctx, tip.x, tip.y, 2.9)
}

export function SignalStrip({ theme, locale, className = '', paused: externalPaused = false }: SignalStripProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const interactionRef = useRef<HTMLButtonElement>(null)
  const telemetry = useRef<Telemetry>({ time: 0, x: 0, y: 0, hover: 0, speed: 0, pulses: [] })
  const externalPausedRef = useRef(externalPaused)
  const updatePlaybackRef = useRef<(() => void) | null>(null)
  const [mode, setMode] = useState<(typeof modes)[number]['key']>('SIGNAL')
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const zh = locale === 'zh'
  const dark = theme === 'dark'

  useEffect(() => {
    externalPausedRef.current = externalPaused
    updatePlaybackRef.current?.()
  }, [externalPaused])

  useEffect(() => {
    const canvas = canvasRef.current
    const interaction = interactionRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !interaction || !context) return

    const surface = canvas
    const button = interaction
    const ctx = context
    const state = telemetry.current
    const colors = ink[theme]
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let frame = 0
    let lastTime = 0
    let lastScroll = window.scrollY
    let targetX = 0
    let targetY = 0
    let targetHover = 0
    let visible = false

    function draw() {
      if (width < 60 || height < 73) return
      const top = 41
      const bottom = height - 24
      const plot = { left: 13, right: width - 13, top, bottom, center: (top + bottom) / 2 }

      ctx.clearRect(0, 0, width, height)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      for (let x = 14.5; x < width; x += 23) {
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
      }
      for (let y = 13.5; y < height; y += 16) {
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
      }
      ctx.strokeStyle = colors.grid
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(plot.left, plot.center)
      ctx.lineTo(plot.right, plot.center)
      ctx.strokeStyle = colors.guide
      ctx.setLineDash([2, 5])
      ctx.stroke()
      ctx.setLineDash([])

      const sample = media.matches
        ? { time: 0.86, x: width / 2, y: plot.center, hover: 0, speed: 0, pulses: [] }
        : state
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, top - 4, width, bottom - top + 8)
      ctx.clip()
      if (mode === 'SIGNAL') drawSignal(ctx, plot, sample, colors)
      else if (mode === 'PACKET') drawPackets(ctx, plot, sample, colors)
      else drawImu(ctx, plot, sample, colors)
      ctx.restore()

      for (const pulse of sample.pulses) {
        const age = sample.time - pulse.at
        const radius = 5 + age * (143 + width * 0.21)
        ctx.globalAlpha = (1 - age / pulseDuration) ** 2
        ctx.beginPath()
        ctx.arc(pulse.x, pulse.y, radius, 0, fullTurn)
        ctx.strokeStyle = colors.glow + '50'
        ctx.lineWidth = 6
        ctx.stroke()
        ctx.strokeStyle = colors.primary
        ctx.lineWidth = 1.4
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    function shouldRun() {
      return visible && !paused && !externalPausedRef.current && !media.matches && !document.hidden
    }

    function tick(now: number) {
      frame = 0
      if (!shouldRun()) return
      const delta = lastTime ? Math.max(0.001, Math.min((now - lastTime) / 1000, 0.045)) : 1 / 60
      const scroll = window.scrollY
      const speed = unit(Math.abs(scroll - lastScroll) / (delta * 1200))
      lastTime = now
      lastScroll = scroll
      const glide = 1 - Math.exp(-delta * 10)
      state.speed += (speed - state.speed) * glide
      state.x += (targetX - state.x) * glide
      state.y += (targetY - state.y) * glide
      state.hover += (targetHover - state.hover) * glide
      state.time += delta * (1 + state.speed * 0.78)
      while (state.pulses.length && state.time - state.pulses[0].at > pulseDuration) state.pulses.shift()
      draw()
      frame = requestAnimationFrame(tick)
    }

    function updatePlayback() {
      if (shouldRun()) {
        if (frame) return
        lastTime = 0
        lastScroll = window.scrollY
        frame = requestAnimationFrame(tick)
      } else {
        cancelAnimationFrame(frame)
        frame = 0
        targetHover = 0
        if (media.matches) state.pulses.length = 0
        if (visible && !document.hidden) draw()
      }
    }

    function updateMotion() {
      setReduced(media.matches)
      updatePlayback()
    }

    function resize() {
      width = surface.clientWidth
      height = surface.clientHeight
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      surface.width = Math.max(1, Math.round(width * ratio))
      surface.height = Math.max(1, Math.round(height * ratio))
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      targetX = width / 2
      targetY = height / 2
      draw()
    }

    function point(event: PointerEvent) {
      if (event.pointerType === 'touch') return
      const rect = surface.getBoundingClientRect()
      targetX = event.clientX - rect.left
      targetY = event.clientY - rect.top
      targetHover = 1
    }

    function resetPointer() {
      targetHover = 0
    }

    function pulse(event: MouseEvent) {
      if (paused || externalPausedRef.current || media.matches) return
      const rect = surface.getBoundingClientRect()
      const x = event.detail ? event.clientX - rect.left : width / 2
      const y = event.detail ? event.clientY - rect.top : height / 2
      if (state.pulses.length >= 4) state.pulses.shift()
      state.pulses.push({ x, y, at: state.time })
      draw()
    }

    updatePlaybackRef.current = updatePlayback
    resize()
    const size = new ResizeObserver(resize)
    size.observe(surface)
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      updatePlayback()
    })
    intersection.observe(surface)
    media.addEventListener('change', updateMotion)
    updateMotion()
    document.addEventListener('visibilitychange', updatePlayback)
    button.addEventListener('pointermove', point, { passive: true })
    button.addEventListener('pointerleave', resetPointer)
    button.addEventListener('click', pulse)

    return () => {
      updatePlaybackRef.current = null
      size.disconnect()
      intersection.disconnect()
      cancelAnimationFrame(frame)
      media.removeEventListener('change', updateMotion)
      document.removeEventListener('visibilitychange', updatePlayback)
      button.removeEventListener('pointermove', point)
      button.removeEventListener('pointerleave', resetPointer)
      button.removeEventListener('click', pulse)
    }
  }, [theme, mode, paused])

  const hint = zh ? '移动或点击交互' : 'Move / click to perturb'
  const status = reduced
    ? (zh ? '静态显示' : 'Reduced motion')
    : paused ? (zh ? '已暂停' : 'Paused') : (zh ? '模拟遥测' : 'Simulated telemetry')
  const glass = dark
    ? 'border-[#486175] bg-[#101d2bee] text-[#d5e5f4]'
    : 'border-[#b6cbdc] bg-[#f8fcfff0] text-[#2c4156]'
  const selected = dark
    ? 'aria-pressed:bg-[#aaeafa] aria-pressed:text-[#0d2b36] enabled:hover:bg-[#263e52] aria-pressed:enabled:hover:bg-[#aaeafa]'
    : 'aria-pressed:bg-[#183e58] aria-pressed:text-white enabled:hover:bg-[#e1edf5] aria-pressed:enabled:hover:bg-[#183e58]'

  return (
    <div
      className={`relative isolate h-[136px] overflow-hidden rounded-2xl border sm:h-[156px] ${dark
        ? 'border-[#324c63] bg-[radial-gradient(ellipse_at_49%_43%,#172b44,#0d1928_61%,#091321)] shadow-[0_16px_34px_-18px_#000b,inset_0_1px_0_#ffffff25]'
        : 'border-[#bfd1df] bg-[radial-gradient(ellipse_at_45%_39%,white,#eef6fb_67%,#e2edf7)] shadow-[0_16px_34px_-20px_#23486865,inset_0_1px_0_white]'} ${className}`}
    >
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 block size-full" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex items-center justify-between gap-2 sm:inset-x-3 sm:top-2.5">
        <div role="group" aria-label={zh ? '遥测模式' : 'Telemetry mode'} className={`pointer-events-auto inline-flex items-center gap-0.5 rounded-full border p-0.5 ${glass}`}>
          {modes.map(item => (
            <button
              key={item.key}
              type="button"
              aria-pressed={mode === item.key}
              className={`min-h-6 rounded-full px-2.5 py-1 font-mono text-[10px] leading-none font-semibold tracking-wide transition-colors sm:px-3 ${selected}`}
              onClick={() => {
                telemetry.current.pulses.length = 0
                setMode(item.key)
              }}
            >
              {zh ? item.zh : item.key}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={reduced}
          className={`pointer-events-auto inline-flex min-h-7 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] leading-none font-semibold sm:gap-1.5 sm:px-3 ${glass} ${dark ? 'enabled:hover:bg-[#263e52]' : 'enabled:hover:bg-[#e1edf5]'}`}
          onClick={() => setPaused(current => !current)}
        >
          {paused ? <Play size={11} aria-hidden="true" /> : <Pause size={11} aria-hidden="true" />}
          {paused ? (zh ? '继续' : 'Resume') : (zh ? '暂停' : 'Pause')}
        </button>
      </div>
      <button
        ref={interactionRef}
        type="button"
        disabled={paused || reduced}
        aria-label={hint}
        className="absolute inset-0 flex items-end justify-start rounded-2xl p-2 text-left focus-visible:outline-offset-[-4px] enabled:cursor-crosshair sm:px-3"
      >
        {!paused && !reduced && (
          <span className={`rounded-full border px-2 py-0.5 font-mono text-[9px] leading-tight font-medium ${glass}`}>{hint}</span>
        )}
      </button>
      <p role="status" className={`pointer-events-none absolute right-2 bottom-2 flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9px] leading-tight font-medium sm:right-3 ${glass}`}>
        <span aria-hidden="true" className={`size-1.5 rounded-full ${dark ? 'bg-[#8ae8f4]' : 'bg-[#1c7388]'}`} />
        {status}
      </p>
    </div>
  )
}

export default SignalStrip
