import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { showcaseBeats } from '../../data/portfolio'
import type { Theme } from '../../types/portfolio'
import type { createMotionTrackScene } from './motionTrackModel'

type MotionTrackShowcaseProps = {
  theme: Theme
  scrollTo: (top: number) => void
  onOpenCaseStudy: () => void
  paused?: boolean
}

const chapters = [
  { label: 'Wearable', start: 0, still: 0.133 },
  { label: 'Hardware', start: 0.25, still: 0.455 },
  { label: 'Firmware', start: 0.55, still: 0.674 },
  { label: 'Sync', start: 0.80, still: 0.923 },
] as const

function smoothstep(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

function runway(section: HTMLElement, stage: HTMLElement) {
  return Math.max(1, section.offsetHeight - stage.offsetHeight)
}

function paintStage(stage: HTMLElement, progress: number, active: number, moving: boolean, reduced: boolean) {
  const warm = 1 - smoothstep(0.15, 0.37, progress)
  const brass = smoothstep(0.20, 0.43, progress) * (1 - 0.60 * smoothstep(0.46, 0.69, progress))
    + 0.58 * smoothstep(0.75, 0.96, progress)
  stage.style.setProperty('--studio-warm', String(warm))
  stage.style.setProperty('--studio-brass', String(brass))
  stage.style.setProperty('--studio-slide', `${(progress - 0.5) * 17}%`)
  stage.style.setProperty('--story-progress', String(progress))
  stage.style.setProperty('--scroll-hint', reduced ? '0' : String(1 - smoothstep(0.025, 0.13, progress)))

  chapters.forEach((chapter, index) => {
    const next = chapters[index + 1]
    const enter = index ? smoothstep(chapter.start - 0.028, chapter.start + 0.028, progress) : 1
    const exit = next ? smoothstep(next.start - 0.028, next.start + 0.028, progress) : 0
    const opacity = moving ? enter * (1 - exit) : Number(index === active)
    const offset = moving ? (1 - enter - exit) * 19 : 0
    stage.style.setProperty(`--chapter-${index}-opacity`, String(opacity))
    stage.style.setProperty(`--chapter-${index}-offset`, `${offset}px`)
  })
}

function chapterStyle(index: number) {
  return {
    opacity: `var(--chapter-${index}-opacity, ${index === 0 ? 1 : 0})`,
    transform: `translate3d(0, var(--chapter-${index}-offset, 0px), 0)`,
  }
}

export function MotionTrackShowcase({ theme, scrollTo, onOpenCaseStudy, paused = false }: MotionTrackShowcaseProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const framingRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<ReturnType<typeof createMotionTrackScene> | null>(null)
  const latestTheme = useRef(theme)
  const visibleRef = useRef(false)
  const pausedRef = useRef(paused)
  const activeRef = useRef(0)
  const retainChapter = useRef(false)
  const [activeBeat, setActiveBeat] = useState(0)
  const [view, setView] = useState<'poster' | 'scene' | 'static'>('poster')
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const dark = theme === 'dark'

  useLayoutEffect(() => {
    latestTheme.current = theme
    sceneRef.current?.setTheme(theme)
  }, [theme])

  useLayoutEffect(() => {
    pausedRef.current = paused
    sceneRef.current?.setActive(visibleRef.current && !document.hidden && !paused)
  }, [paused])

  useLayoutEffect(() => {
    if (!retainChapter.current) return
    retainChapter.current = false
    const section = sectionRef.current!
    const stage = stageRef.current!
    const start = window.scrollY + section.getBoundingClientRect().top
    const top = reduced ? start : start + runway(section, stage) * chapters[activeRef.current].still
    window.scrollTo({ top, behavior: 'instant' })
  }, [reduced])

  useEffect(() => {
    const section = sectionRef.current!
    const stage = stageRef.current!
    const container = canvasRef.current!
    const framing = framingRef.current!
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let settle = 0
    let visible = false
    let progress = 0
    let lastPaintedProgress = -1
    let lastPaintedActive = -1
    let lastPaintedManual = false
    let disposed = false
    let unavailable = false
    let factory: typeof createMotionTrackScene | undefined
    let requested = false

    function readScroll() {
      frame = 0
      if (!visible) return
      const manual = motion.matches
      progress = manual
        ? chapters[activeRef.current].still
        : Math.max(0, Math.min(1, -section.getBoundingClientRect().top / runway(section, stage)))
      const index = manual ? activeRef.current : chapters.reduce(
        (current, chapter, next) => progress >= chapter.start ? next : current, 0,
      )
      if (activeRef.current !== index) {
        activeRef.current = index
        setActiveBeat(index)
      }
      if (
        Math.abs(progress - lastPaintedProgress) >= 0.0002
        || activeRef.current !== lastPaintedActive
        || manual !== lastPaintedManual
      ) {
        lastPaintedProgress = progress
        lastPaintedActive = activeRef.current
        lastPaintedManual = manual
        paintStage(stage, progress, index, !manual, manual)
        window.clearTimeout(settle)
        // Bring the selected caption to full contrast when a reader stops in a crossfade.
        if (!manual && chapters.some(chapter => Math.abs(progress - chapter.start) < 0.028 && chapter.start > 0)) {
          settle = window.setTimeout(() => paintStage(stage, progress, index, false, false), 160)
        }
      }
      sceneRef.current?.setProgress(progress)
    }

    function scheduleScroll() {
      if (visible && !frame) frame = requestAnimationFrame(readScroll)
    }

    function releaseScene() {
      const scene = sceneRef.current
      sceneRef.current = null
      scene?.canvas.removeEventListener('webglcontextlost', sceneUnavailable)
      scene?.dispose()
    }

    function sceneUnavailable() {
      unavailable = true
      releaseScene()
      setView('static')
    }

    function enter() {
      if (!visible || disposed || unavailable || sceneRef.current || !factory) return
      try {
        const scene = factory(container, framing, latestTheme.current, () => {
          if (!disposed && !unavailable) setView('scene')
        })
        sceneRef.current = scene
        scene.canvas.addEventListener('webglcontextlost', sceneUnavailable)
        scene.setReducedMotion(motion.matches)
        scene.setProgress(progress)
        scene.setActive(!document.hidden && !pausedRef.current)
      } catch {
        sceneUnavailable()
      }
    }

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      visibleRef.current = visible
      if (!visible) {
        cancelAnimationFrame(frame)
        window.clearTimeout(settle)
        frame = 0
        sceneRef.current?.setActive(false)
        return
      }

      cancelAnimationFrame(frame)
      readScroll()
      sceneRef.current?.setActive(!document.hidden && !pausedRef.current)
      if (factory) enter()
      else if (!requested) {
        requested = true
        void import('./motionTrackModel').then(module => {
          factory = module.createMotionTrackScene
          enter()
        }).catch(() => {
          if (!disposed) sceneUnavailable()
        })
      }
    })

    function updateSize() {
      sceneRef.current?.resize()
      scheduleScroll()
    }

    const resize = new ResizeObserver(updateSize)
    resize.observe(section)
    resize.observe(container)
    resize.observe(framing)
    intersection.observe(stage)

    function updateMotion() {
      retainChapter.current = visible && Math.abs(stage.getBoundingClientRect().top) < 2
      setReduced(motion.matches)
      sceneRef.current?.setReducedMotion(motion.matches)
      scheduleScroll()
    }

    function updateVisibility() {
      sceneRef.current?.setActive(visible && !document.hidden && !pausedRef.current)
    }

    window.addEventListener('scroll', scheduleScroll, { passive: true })
    window.addEventListener('resize', updateSize, { passive: true })
    document.addEventListener('visibilitychange', updateVisibility)
    motion.addEventListener('change', updateMotion)

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      intersection.disconnect()
      resize.disconnect()
      window.removeEventListener('scroll', scheduleScroll)
      window.removeEventListener('resize', updateSize)
      document.removeEventListener('visibilitychange', updateVisibility)
      motion.removeEventListener('change', updateMotion)
      releaseScene()
    }
  }, [])

  function selectBeat(index: number) {
    const stage = stageRef.current!
    const section = sectionRef.current!
    const progress = chapters[index].still
    if (reduced) {
      activeRef.current = index
      setActiveBeat(index)
      paintStage(stage, progress, index, false, true)
      sceneRef.current?.setProgress(progress)
      return
    }
    scrollTo(window.scrollY + section.getBoundingClientRect().top + runway(section, stage) * progress)
  }

  function point(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch' || !sceneRef.current) return
    const bounds = event.currentTarget.getBoundingClientRect()
    sceneRef.current.setPointer(
      2 * (event.clientX - bounds.left) / bounds.width - 1,
      2 * (event.clientY - bounds.top) / bounds.height - 1,
    )
  }

  const panel = dark ? 'border-[#2b2824] bg-[#161513]/95' : 'border-[#ddd6ca] bg-[#faf8f3]/95'
  const chapterButton = dark
    ? 'aria-pressed:bg-[#342922] aria-pressed:text-[var(--ink)]'
    : 'aria-pressed:bg-[var(--ink)] aria-pressed:text-[var(--paper)]'

  function chapterButtons() {
    return showcaseBeats.map((item, index) => (
      <button
        key={item.id}
        type="button"
        aria-controls={`showcase-${item.id}`}
        aria-label={`${item.index} ${chapters[index].label}`}
        aria-pressed={activeBeat === index}
        title={chapters[index].label}
        onClick={() => selectBeat(index)}
        className={`inline-grid size-8 place-items-center font-mono text-[11px] font-medium tabular-nums text-[var(--muted)] hover:bg-[var(--hairline)] sm:size-9 lg:size-10 ${chapterButton}`}
      >
        {item.index}
      </button>
    ))
  }

  return (
    <section
      ref={sectionRef}
      id="showcase"
      tabIndex={-1}
      aria-labelledby="motiontrack-heading"
      className={`relative w-full bg-[var(--paper)] ${reduced ? '' : 'min-h-[340vh] lg:min-h-[440vh]'}`}
    >
      <div
        ref={stageRef}
        data-motiontrack-stage
        className="sticky top-0 isolate h-[100dvh] w-full overflow-hidden text-[var(--ink)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: dark
              ? 'radial-gradient(ellipse at 61% 47%, #1a1714 0%, #14120f 41%, #0c0b0a 78%)'
              : 'radial-gradient(ellipse at 59% 44%, #faf7f1 4%, #f5f1e9 49%, #f0ece4 96%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-[14%] inset-y-0"
          style={{
            opacity: 'var(--studio-warm, 1)',
            background: dark
              ? 'radial-gradient(ellipse at 63% 32%, #e4b58c2c, #c88d6212 25%, transparent 56%)'
              : 'radial-gradient(ellipse at 60% 36%, #fff9efcc, #fff7eb76 25%, transparent 58%)',
            transform: 'translate3d(var(--studio-slide, -8.5%), 0, 0)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-[14%] inset-y-0"
          style={{
            opacity: 'var(--studio-brass, 0)',
            background: dark
              ? 'radial-gradient(ellipse at 67% 44%, #b5804838, #9f61331d 30%, transparent 60%)'
              : 'radial-gradient(ellipse at 66% 44%, #e7ceae80, #ecd8bd48 28%, transparent 59%)',
            transform: 'translate3d(var(--studio-slide, 0%), 0, 0)',
          }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[linear-gradient(to_bottom,var(--paper),transparent)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,var(--paper),transparent)]" />
        <div ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />

        <div className="relative mx-auto grid size-full max-w-[105rem] grid-rows-[auto_minmax(0,1fr)_auto] gap-2.5 px-3 pt-[max(5rem,calc(var(--nav-height,3.5rem)+1rem))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:gap-4 sm:px-7 lg:px-[clamp(2rem,4vw,5rem)] [@media(max-height:560px)]:gap-1.5 [@media(max-height:560px)]:pt-[calc(var(--nav-height,3.5rem)+0.5rem)] [@media(max-height:560px)]:pb-2.5">
          <header className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 id="motiontrack-heading" className="font-mono text-[10px] tracking-[0.14em] text-[var(--accent-fg)] uppercase sm:text-xs">
                MotionTrack
              </h2>
              <p role="status" className="flex items-center gap-1.5 font-mono text-[10px] leading-none text-[var(--muted)] sm:text-[11px]">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--accent)]" />
                {view === 'static' ? 'Static view' : 'Simulated telemetry'}
              </p>
            </div>
            <div className="mt-1.5 grid min-w-0 sm:mt-2">
              {showcaseBeats.map((item, index) => (
                <h3
                  key={item.id}
                  id={`showcase-${item.id}-title`}
                  aria-hidden={activeBeat !== index}
                  style={chapterStyle(index)}
                  className="col-start-1 row-start-1 self-start font-serif text-[clamp(2rem,4.6vw,4.125rem)] leading-none font-normal tracking-[-0.02em] will-change-[opacity,transform] [@media(max-height:440px)]:text-2xl"
                >
                  {item.title}
                </h3>
              ))}
            </div>
          </header>

          <div className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[clamp(15rem,23vw,22rem)_minmax(0,1fr)_3.5rem] lg:grid-rows-1 lg:gap-x-[clamp(1rem,2vw,2.75rem)]">
            <div
              ref={framingRef}
              data-cursor="INSPECT"
              onPointerMove={point}
              onPointerLeave={() => sceneRef.current?.setPointer(0, 0)}
              className="relative col-start-1 row-start-1 min-h-0 min-w-0 lg:col-start-2 motion-safe:max-lg:mb-5"
            >
              {view !== 'scene' && (
                <img
                  src={`${import.meta.env.BASE_URL}showcase/motiontrack.avif`}
                  width={1200}
                  height={600}
                  decoding="async"
                  loading="lazy"
                  alt={view === 'static' ? 'MotionTrack forearm enclosure with 08 lit on the OLED' : ''}
                  className="absolute top-1/2 left-1/2 max-h-[92%] w-[min(98%,58rem)] -translate-1/2 object-contain saturate-75 sepia-[.45]"
                />
              )}
            </div>

            <p
              className="pointer-events-none col-start-1 row-start-1 hidden items-center gap-1.5 self-end justify-self-center pb-1 text-[10px] font-medium text-[var(--muted)] motion-safe:max-lg:flex"
              style={{ opacity: 'var(--scroll-hint, 1)' }}
            >
              <ArrowDown size={12} aria-hidden="true" />
              Scroll to explore
            </p>

            <div className={`relative col-start-1 row-start-2 grid min-w-0 border lg:row-start-1 lg:self-center ${panel}`}>
              {showcaseBeats.map((item, index) => (
                <article
                  key={item.id}
                  id={`showcase-${item.id}`}
                  aria-labelledby={`showcase-${item.id}-title`}
                  aria-hidden={activeBeat !== index}
                  style={chapterStyle(index)}
                  className={`col-start-1 row-start-1 min-w-0 self-center px-3.5 py-2.5 will-change-[opacity,transform] sm:px-5 lg:p-6 [@media(max-height:440px)]:py-2 ${activeBeat !== index ? 'pointer-events-none' : ''}`}
                >
                  <p className="flex items-center gap-2 font-mono text-[10px] leading-tight tracking-[0.12em] text-[var(--accent-fg)] uppercase lg:text-[11px]">
                    <span aria-hidden="true" className="h-px w-3.5 bg-current lg:w-5" />
                    {item.kicker}
                  </p>
                  <p className="mt-1.5 font-sans text-[13px] leading-[1.42] text-pretty text-[var(--muted)] sm:text-sm lg:mt-3 lg:leading-relaxed [@media(max-height:440px)]:text-xs">
                    {item.body}
                  </p>
                  <dl className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-[var(--hairline)] pt-2 font-mono text-[10px] leading-tight lg:mt-4 lg:pt-3 lg:text-[11px] [@media(max-height:440px)]:hidden">
                    <dt className="text-[var(--muted)]">{item.telemetryLabel}</dt>
                    <dd className="font-medium text-[var(--accent-fg)]">{item.telemetryValue}</dd>
                  </dl>
                </article>
              ))}
            </div>

            <div role="group" aria-label="Showcase chapters" className="col-start-3 row-start-1 hidden items-center justify-end lg:flex">
              <div className="flex items-stretch gap-1.5">
                <div className="relative w-px bg-[var(--hairline)]" aria-hidden="true">
                  <div
                    className="absolute inset-0 origin-top bg-[var(--accent)]"
                    style={{ transform: 'scaleY(var(--story-progress, 0))' }}
                  />
                </div>
                <div className="grid gap-0.5">{chapterButtons()}</div>
              </div>
            </div>
          </div>

          <footer className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-1.5 gap-y-1.5 border-t border-[var(--hairline)] pt-2 sm:gap-x-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <div className="col-span-2 grid min-w-0 lg:col-span-1 [@media(max-height:440px)]:hidden">
              {showcaseBeats.map((item, index) => (
                <ul
                  key={item.id}
                  aria-hidden={activeBeat !== index}
                  style={{ opacity: chapterStyle(index).opacity }}
                  className="col-start-1 row-start-1 flex flex-wrap content-center items-center gap-x-2 gap-y-1 py-0.5 sm:gap-x-3"
                >
                  {item.chips.map(entry => (
                    <li key={entry} className="border-l border-[var(--hairline)] pl-2 font-mono text-[10px] leading-tight text-[var(--muted)] first:border-0 first:pl-0 sm:pl-3 sm:text-[11px]">
                      {entry}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
            <p
              className="pointer-events-none hidden items-center gap-1.5 px-2 text-xs font-medium whitespace-nowrap text-[var(--muted)] motion-safe:lg:flex"
              style={{ opacity: 'var(--scroll-hint, 1)' }}
            >
              <ArrowDown size={12} aria-hidden="true" />
              Scroll to explore
            </p>
            <div role="group" aria-label="Showcase chapters" className="col-start-1 flex items-center gap-0.5 lg:hidden">
              {chapterButtons()}
            </div>
            <button
              type="button"
              aria-haspopup="dialog"
              data-cursor="OPEN"
              onClick={event => {
                event.currentTarget.focus({ preventScroll: true })
                onOpenCaseStudy()
              }}
              className="col-start-2 inline-flex min-h-9 max-w-full items-center justify-center gap-1.5 justify-self-end bg-[var(--ink)] px-2.5 py-1.5 text-left font-sans text-[11px] leading-tight font-medium text-[var(--paper)] hover:bg-[var(--accent)] hover:text-[var(--elevated)] sm:min-h-10 sm:gap-2.5 sm:px-4 sm:text-xs lg:col-start-3"
            >
              Inspect full case study
              <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
            </button>
          </footer>
        </div>
      </div>
    </section>
  )
}
