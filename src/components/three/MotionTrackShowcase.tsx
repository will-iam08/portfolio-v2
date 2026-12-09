import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { showcaseBeats, t } from '../../data/portfolio'
import type { Locale, Theme } from '../../types/portfolio'
import type { createMotionTrackScene } from './motionTrackModel'

type MotionTrackShowcaseProps = {
  theme: Theme
  locale: Locale
  scrollTo: (top: number) => void
  onOpenCaseStudy: () => void
  paused?: boolean
}

const chapters = [
  { en: 'Wearable', zh: '穿戴', start: 0, still: 0.133 },
  { en: 'Hardware', zh: '硬件', start: 0.25, still: 0.455 },
  { en: 'Firmware', zh: '固件', start: 0.55, still: 0.674 },
  { en: 'Sync', zh: '同步', start: 0.80, still: 0.923 },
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
  const cool = smoothstep(0.20, 0.43, progress) * (1 - 0.60 * smoothstep(0.46, 0.69, progress))
    + 0.58 * smoothstep(0.75, 0.96, progress)
  stage.style.setProperty('--studio-warm', String(warm))
  stage.style.setProperty('--studio-cool', String(cool))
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

export function MotionTrackShowcase({ theme, locale, scrollTo, onOpenCaseStudy, paused = false }: MotionTrackShowcaseProps) {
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
  const zh = locale === 'zh'
  const dark = theme === 'dark'

  useEffect(() => {
    latestTheme.current = theme
    sceneRef.current?.setTheme(theme)
  }, [theme])

  useEffect(() => {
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

  const chapterLabel = zh ? '展示章节' : 'Showcase chapters'
  const scrollHint = zh ? '向下滚动探索' : 'Scroll to explore'
  const telemetry = view === 'static' ? (zh ? '静态展示' : 'Static view') : (zh ? '模拟遥测' : 'Simulated telemetry')
  const glass = dark
    ? 'border-white/[0.14] bg-[#0e1520]/94 shadow-[0_18px_52px_-20px_#0009,inset_0_1px_0_#ffffff0d]'
    : 'border-white/80 bg-white/94 shadow-[0_18px_52px_-22px_#263d6040,inset_0_1px_0_white]'
  const accent = dark ? 'text-[#a0e7fa]' : 'text-[#17526d]'
  const quiet = dark ? 'text-[#c6d4e4]' : 'text-[#384959]'
  const chip = dark ? 'border-[#53667a] bg-[#1b2837] text-[#e0eaf7]' : 'border-[#c6d5e2] bg-[#f0f5fa] text-[#273c52]'
  const hint = dark ? 'text-[#e0ecf8]' : 'text-[#33495c]'
  const chapterButton = dark
    ? 'text-[#ccdaeb] hover:bg-white/10 aria-pressed:bg-[#b8e8f7] aria-pressed:text-[#0d2632]'
    : 'text-[#34485b] hover:bg-[#d9e8f2] aria-pressed:bg-[#183d55] aria-pressed:text-white'

  function chapterButtons() {
    return showcaseBeats.map((item, index) => (
      <button
        key={item.id}
        type="button"
        aria-controls={`showcase-${item.id}`}
        aria-label={`${item.index} ${chapters[index][locale]}`}
        aria-pressed={activeBeat === index}
        title={chapters[index][locale]}
        onClick={() => selectBeat(index)}
        className={`relative inline-grid size-8 place-items-center rounded-full font-mono text-[11px] font-semibold tabular-nums transition-colors sm:size-9 lg:size-10 ${chapterButton}`}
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
      className={`relative w-full bg-paper ${reduced ? '' : 'min-h-[340vh] lg:min-h-[440vh]'}`}
    >
      <div
        ref={stageRef}
        data-motiontrack-stage
        className={`sticky top-0 isolate h-[100dvh] w-full overflow-hidden ${dark ? 'bg-[#05070b] text-[#f1f6ff]' : 'bg-[#f4f6fa] text-[#101a29]'}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: dark
              ? 'radial-gradient(ellipse at 61% 47%, #182737 0%, #0c131e 38%, #05070b 78%)'
              : 'radial-gradient(ellipse at 59% 44%, #fff 4%, #f4f6fa 49%, #e7eef6 96%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-[14%] inset-y-0"
          style={{
            opacity: 'var(--studio-warm, 1)',
            background: dark
              ? 'radial-gradient(ellipse at 63% 32%, #eac2a32e, #dfaa8012 25%, transparent 56%)'
              : 'radial-gradient(ellipse at 60% 36%, #fff1e7d4, #fff7f287 25%, transparent 58%)',
            transform: 'translate3d(var(--studio-slide, -8.5%), 0, 0)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-[14%] inset-y-0"
          style={{
            opacity: 'var(--studio-cool, 0)',
            background: dark
              ? 'radial-gradient(ellipse at 67% 44%, #308add45, #2c59a724 30%, transparent 60%)'
              : 'radial-gradient(ellipse at 66% 44%, #b9ddf99e, #d8e6ff95 28%, transparent 59%)',
            transform: 'translate3d(var(--studio-slide, 0%), 0, 0)',
          }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[linear-gradient(to_bottom,var(--paper),transparent)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,var(--paper),transparent)]" />
        <div ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />

        <div className="relative mx-auto grid size-full max-w-[105rem] grid-rows-[auto_minmax(0,1fr)_auto] gap-2.5 px-3 pt-[max(5rem,calc(var(--nav-height,3.5rem)+1rem))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:gap-4 sm:px-7 lg:px-[clamp(2rem,4vw,5rem)] [@media(max-height:560px)]:gap-1.5 [@media(max-height:560px)]:pt-[calc(var(--nav-height,3.5rem)+0.5rem)] [@media(max-height:560px)]:pb-2.5">
          <header className="min-w-0">
            <h2 id="motiontrack-heading" className="sr-only">MotionTrack</h2>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className={`font-mono text-[9px] font-semibold tracking-[0.09em] sm:text-[11px] sm:tracking-[0.16em] ${accent}`}>
                {zh ? '01 // MOTIONTRACK · 精选三维系统' : '01 // MOTIONTRACK · FEATURED 3D SYSTEM'}
              </p>
              <p role="status" className={`flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[9px] leading-none font-medium sm:px-3 sm:py-1.5 sm:text-[11px] ${chip}`}>
                <span aria-hidden="true" className={`size-1.5 rounded-full ${dark ? 'bg-[#83dbf1] shadow-[0_0_8px_#79d7f5a0]' : 'bg-[#22758e]'}`} />
                {view === 'static' || zh ? telemetry : (
                  <>
                    <span className="sm:hidden">Simulated</span>
                    <span className="hidden sm:inline">{telemetry}</span>
                  </>
                )}
              </p>
            </div>
            <div className="mt-1.5 grid min-w-0 sm:mt-2">
              {showcaseBeats.map((item, index) => (
                <h3
                  key={item.id}
                  id={`showcase-${item.id}-title`}
                  aria-hidden={activeBeat !== index}
                  style={chapterStyle(index)}
                  className="col-start-1 row-start-1 self-start text-[clamp(1.25rem,3.2vw,3rem)] leading-[1.1] font-semibold tracking-[-0.045em] will-change-[opacity,transform] [@media(max-height:440px)]:text-lg"
                >
                  {t(item.title, locale)}
                </h3>
              ))}
            </div>
          </header>

          <div className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[clamp(15rem,23vw,22rem)_minmax(0,1fr)_3.5rem] lg:grid-rows-1 lg:gap-x-[clamp(1rem,2vw,2.75rem)]">
            <div
              ref={framingRef}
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
                  alt={view === 'static' ? (zh ? 'MotionTrack 前臂外壳及显示 08 的 OLED 屏幕' : 'MotionTrack forearm enclosure with 08 lit on the OLED') : ''}
                  className="absolute top-1/2 left-1/2 max-h-[92%] w-[min(98%,58rem)] -translate-1/2 rounded-[1.5rem] object-contain"
                />
              )}
            </div>

            <p
              className={`pointer-events-none col-start-1 row-start-1 hidden items-center gap-1.5 self-end justify-self-center pb-1 text-[10px] font-medium motion-safe:max-lg:flex ${hint}`}
              style={{ opacity: 'var(--scroll-hint, 1)' }}
            >
              <ArrowDown size={12} aria-hidden="true" />
              {scrollHint}
            </p>

            <div className={`relative col-start-1 row-start-2 grid min-w-0 rounded-[1.35rem] border lg:row-start-1 lg:self-center lg:rounded-3xl ${glass}`}>
              {showcaseBeats.map((item, index) => (
                <article
                  key={item.id}
                  id={`showcase-${item.id}`}
                  aria-labelledby={`showcase-${item.id}-title`}
                  aria-hidden={activeBeat !== index}
                  style={chapterStyle(index)}
                  className={`col-start-1 row-start-1 min-w-0 self-center px-3.5 py-2.5 will-change-[opacity,transform] sm:px-5 lg:p-6 [@media(max-height:440px)]:py-2 ${activeBeat !== index ? 'pointer-events-none' : ''}`}
                >
                  <p className={`flex items-center gap-2 font-mono text-[10px] leading-tight font-semibold tracking-[0.08em] uppercase lg:text-[11px] ${accent}`}>
                    <span aria-hidden="true" className="h-px w-3.5 bg-current lg:w-5" />
                    {t(item.kicker, locale)}
                  </p>
                  <p className={`mt-1.5 text-[13px] leading-[1.42] text-pretty sm:text-sm lg:mt-3 lg:leading-relaxed [@media(max-height:440px)]:text-xs ${quiet}`}>
                    {t(item.body, locale)}
                  </p>
                  <dl className={`mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t pt-2 font-mono text-[10px] leading-tight lg:mt-4 lg:pt-3 lg:text-[11px] [@media(max-height:440px)]:hidden ${dark ? 'border-white/15' : 'border-[#bdcedf]'}`}>
                    <dt className={quiet}>{t(item.telemetryLabel, locale)}</dt>
                    <dd className={`font-semibold ${accent}`}>{t(item.telemetryValue, locale)}</dd>
                  </dl>
                </article>
              ))}
            </div>

            <div role="group" aria-label={chapterLabel} className="col-start-3 row-start-1 hidden items-center justify-end lg:flex">
              <div className={`flex items-stretch gap-2 rounded-full border p-1.5 pl-2.5 ${glass}`}>
                <div className={`relative my-4 w-px overflow-hidden rounded-full ${dark ? 'bg-[#607489]' : 'bg-[#a5bbcf]'}`} aria-hidden="true">
                  <div
                    className={`absolute inset-0 origin-top ${dark ? 'bg-[#9ee9ff] shadow-[0_0_7px_#64dcfb]' : 'bg-[#136080]'}`}
                    style={{ transform: 'scaleY(var(--story-progress, 0))' }}
                  />
                </div>
                <div className="grid gap-0.5">{chapterButtons()}</div>
              </div>
            </div>
          </div>

          <footer className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-1.5 gap-y-1.5 rounded-2xl border p-1.5 sm:gap-x-3 sm:p-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:rounded-full lg:pl-4 ${glass}`}>
            <div className="col-span-2 grid min-w-0 lg:col-span-1 [@media(max-height:440px)]:hidden">
              {showcaseBeats.map((item, index) => (
                <ul
                  key={item.id}
                  aria-hidden={activeBeat !== index}
                  style={{ opacity: chapterStyle(index).opacity }}
                  className="col-start-1 row-start-1 flex flex-wrap content-center items-center gap-1 px-0.5 py-0.5 sm:gap-1.5"
                >
                  {item.chips.map(entry => (
                    <li key={t(entry, 'en')} className={`rounded-full border px-1.5 py-0.5 font-mono text-[9px] leading-tight font-medium sm:px-2.5 sm:py-1 sm:text-[10px] ${chip}`}>
                      {t(entry, locale)}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
            <p
              className={`pointer-events-none hidden items-center gap-1.5 whitespace-nowrap px-2 text-xs font-medium motion-safe:lg:flex ${hint}`}
              style={{ opacity: 'var(--scroll-hint, 1)' }}
            >
              <ArrowDown size={12} aria-hidden="true" />
              {scrollHint}
            </p>
            <div role="group" aria-label={chapterLabel} className="col-start-1 flex items-center gap-0.5 lg:hidden">
              {chapterButtons()}
            </div>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={event => {
                event.currentTarget.focus({ preventScroll: true })
                onOpenCaseStudy()
              }}
              className={`col-start-2 inline-flex min-h-9 max-w-full items-center justify-center gap-1.5 justify-self-end rounded-full border px-2.5 py-1.5 text-left text-[11px] leading-tight font-semibold transition-colors sm:min-h-10 sm:gap-2.5 sm:px-4 sm:text-xs lg:col-start-3 ${dark
                ? 'border-[#58778c] bg-[#21374a] text-[#eff9ff] hover:bg-[#304d63]'
                : 'border-[#b4cadd] bg-[#e6f0f8] text-[#18354b] hover:bg-[#d7e8f6]'}`}
            >
              {zh ? '查看完整项目详情' : 'Inspect full case study'}
              <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
            </button>
          </footer>
        </div>
      </div>
    </section>
  )
}
