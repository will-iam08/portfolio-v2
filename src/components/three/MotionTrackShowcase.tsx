import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import { showcaseBeats, t } from '../../data/portfolio'
import type { Locale, Theme } from '../../types/portfolio'
import type { createMotionTrackScene } from './motionTrackModel'

type MotionTrackShowcaseProps = {
  theme: Theme
  locale: Locale
  scrollTo: (top: number) => void
  onOpenCaseStudy: () => void
}

const chapters = [
  { en: 'Wearable', zh: '穿戴', still: 0.38 },
  { en: 'Hardware', zh: '硬件', still: 1.53 },
  { en: 'Firmware', zh: '固件', still: 2.59 },
  { en: 'Sync', zh: '同步', still: 3.70 },
] as const

function readingLine(stage: HTMLElement) {
  const top = Number.parseFloat(getComputedStyle(stage).top)
  if (window.matchMedia('(min-width: 64rem)').matches) return top + stage.clientHeight * 0.23
  const bottom = top + stage.clientHeight
  return bottom + Math.min(68, (window.innerHeight - bottom) * 0.26)
}

function chapterRange(chapter: Element, start: number) {
  const next = chapter.nextElementSibling
  return next ? Math.max(1, next.getBoundingClientRect().top - start) : window.innerHeight * 0.48
}

function StaticView({ index, locale, failed }: { index: number; locale: Locale; failed: boolean }) {
  const zh = locale === 'zh'
  if (index === 1) {
    return (
      <dl className="mx-auto grid max-w-sm grid-cols-2 gap-1.5 px-1 text-center font-mono text-[10px] leading-snug sm:gap-3 sm:text-xs">
        <div className="col-span-2 rounded border border-hairline bg-elevated px-2 py-1 sm:px-3 sm:py-2">
          <dt className="text-muted">{zh ? '微控制器' : 'Microcontroller'}</dt>
          <dd className="mt-0.5 font-medium text-ink">ESP32 DOIT DevKit V1</dd>
        </div>
        <div className="rounded border border-hairline bg-elevated px-1.5 py-1 sm:px-2 sm:py-2">
          <dt className="font-medium text-ink">MPU6050</dt>
          <dd className="mt-0.5 text-accent-fg">SDA 32 · SCL 33</dd>
        </div>
        <div className="rounded border border-hairline bg-elevated px-1.5 py-1 sm:px-2 sm:py-2">
          <dt className="font-medium text-ink">SSD1306 OLED</dt>
          <dd className="mt-0.5 text-accent-fg">SDA 21 · SCL 22</dd>
        </div>
        <div className="col-span-2 text-muted">
          <dt className="sr-only">{zh ? '原型电源' : 'Prototype power'}</dt>
          <dd>{zh ? '9 V 电池与面包板稳压模块' : '9 V battery and breadboard regulator'}</dd>
        </div>
      </dl>
    )
  }
  return (
    <img
      src={`${import.meta.env.BASE_URL}showcase/motiontrack.avif`}
      width={1200}
      height={600}
      decoding="async"
      loading="lazy"
      alt={failed ? (zh ? 'MotionTrack 前臂外壳及显示 08 的 OLED 屏幕' : 'MotionTrack forearm enclosure with 08 lit on the OLED') : ''}
      className="size-full object-contain"
    />
  )
}

export function MotionTrackShowcase({ theme, locale, scrollTo, onOpenCaseStudy }: MotionTrackShowcaseProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const storyRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<ReturnType<typeof createMotionTrackScene> | null>(null)
  const latestTheme = useRef(theme)
  const [activeBeat, setActiveBeat] = useState(0)
  const [view, setView] = useState<'poster' | 'scene' | 'static'>('poster')
  const zh = locale === 'zh'

  useEffect(() => {
    latestTheme.current = theme
    sceneRef.current?.setTheme(theme)
  }, [theme])

  useEffect(() => {
    const stage = stageRef.current!
    const container = canvasRef.current!
    const story = storyRef.current!
    const articles = Array.from(story.children)
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = false
    let progress = 0
    let disposed = false
    let unavailable = false
    let factory: typeof createMotionTrackScene | undefined
    let requested = false

    function readScroll() {
      frame = 0
      const line = readingLine(stage)
      let index = 0
      for (let next = 1; next < articles.length; next++) {
        if (articles[next].getBoundingClientRect().top <= line) index = next
      }
      const chapter = articles[index]
      const start = chapter.getBoundingClientRect().top
      const fraction = Math.max(0, Math.min(1, (line - start) / chapterRange(chapter, start)))
      progress = motion.matches ? chapters[index].still : index + fraction
      sceneRef.current?.setProgress(progress)
      setActiveBeat(index)
    }

    function scheduleScroll() {
      if (visible && !frame) frame = requestAnimationFrame(readScroll)
    }

    function sceneUnavailable() {
      unavailable = true
      releaseScene()
      setView('static')
    }

    function releaseScene() {
      const scene = sceneRef.current
      sceneRef.current = null
      scene?.canvas.removeEventListener('webglcontextlost', sceneUnavailable)
      scene?.dispose()
    }

    function enter() {
      if (!visible || disposed || unavailable || sceneRef.current || !factory) return
      try {
        const scene = factory(container, latestTheme.current)
        sceneRef.current = scene
        scene.canvas.addEventListener('webglcontextlost', sceneUnavailable)
        scene.setReducedMotion(motion.matches)
        scene.setProgress(progress)
        scene.setActive(!document.hidden)
        setView('scene')
      } catch {
        sceneUnavailable()
      }
    }

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (!visible) {
        cancelAnimationFrame(frame)
        frame = 0
        sceneRef.current?.setActive(false)
        return
      }

      readScroll()
      sceneRef.current?.setActive(!document.hidden)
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
    resize.observe(container)
    resize.observe(story)
    intersection.observe(stage)

    function updateMotion() {
      sceneRef.current?.setReducedMotion(motion.matches)
      scheduleScroll()
    }

    function updateVisibility() {
      sceneRef.current?.setActive(visible && !document.hidden)
    }

    window.addEventListener('scroll', scheduleScroll, { passive: true })
    window.addEventListener('resize', updateSize, { passive: true })
    document.addEventListener('visibilitychange', updateVisibility)
    motion.addEventListener('change', updateMotion)

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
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
    const chapter = storyRef.current!.children[index]
    const start = chapter.getBoundingClientRect().top
    const fraction = chapters[index].still - index
    scrollTo(window.scrollY + start - readingLine(stage) + chapterRange(chapter, start) * fraction)
  }

  function point(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch' || !sceneRef.current) return
    const bounds = event.currentTarget.getBoundingClientRect()
    sceneRef.current.setPointer(
      2 * (event.clientX - bounds.left) / bounds.width - 1,
      2 * (event.clientY - bounds.top) / bounds.height - 1,
    )
  }

  const beat = showcaseBeats[activeBeat]

  return (
    <section
      id="showcase"
      tabIndex={-1}
      aria-labelledby="showcase-title"
      className="showcase mx-auto max-w-6xl px-5 pb-14 sm:px-8 lg:pb-20"
    >
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-t border-hairline pt-6 sm:mb-8">
        <div>
          <p className="font-mono text-xs font-medium tracking-wider text-accent-fg">
            {zh ? '精选项目 · 嵌入式系统' : 'FEATURED PROJECT / EMBEDDED SYSTEMS'}
          </p>
          <h2 id="showcase-title" className="mt-3 text-[clamp(2.75rem,8vw,6rem)] leading-none font-semibold tracking-tight text-ink">
            MotionTrack
          </h2>
        </div>
        <p className="font-mono text-xs text-muted">{zh ? '滚动页面或选择章节' : 'Scroll or choose a chapter'}</p>
      </header>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:gap-10">
        <div
          ref={stageRef}
          role="group"
          aria-label={zh ? 'MotionTrack 穿戴设备三维展示' : 'MotionTrack wearable showcase'}
          className="showcase-stage sticky z-10 isolate w-full self-start border border-hairline text-ink lg:col-span-7"
        >
          <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-3 font-mono text-[11px] sm:inset-x-5 sm:top-4">
            <dl>
              <dt className="text-muted">{t(beat.telemetryLabel, locale)}</dt>
              <dd className="mt-0.5 font-medium text-ink">{t(beat.telemetryValue, locale)}</dd>
            </dl>
            <span role="status" className="min-w-max text-muted">
              {view === 'static'
                ? (zh ? '静态展示' : 'Static view')
                : (zh ? '三维概念模型' : '3D concept')}
            </span>
          </div>

          <div
            onPointerMove={point}
            onPointerLeave={() => sceneRef.current?.setPointer(0, 0)}
            className="absolute inset-x-2 top-13 bottom-13 grid place-items-center overflow-clip sm:inset-x-3 sm:top-15 sm:bottom-15"
          >
            {view !== 'scene' && <StaticView index={activeBeat} locale={locale} failed={view === 'static'} />}
            <div ref={canvasRef} className="absolute inset-0" aria-hidden="true" />
          </div>

          <div
            role="group"
            aria-label={zh ? '展示章节' : 'Showcase chapters'}
            className="absolute inset-x-0 bottom-0 grid grid-cols-4 divide-x divide-hairline border-t border-hairline bg-elevated/90"
          >
            {showcaseBeats.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-controls={`showcase-${item.id}`}
                aria-pressed={activeBeat === index}
                onClick={() => selectBeat(index)}
                className="flex min-h-10 min-w-0 items-center justify-center gap-1.5 border-b-2 border-transparent px-1.5 py-2 font-mono text-[11px] font-medium text-muted focus-visible:outline-offset-[-4px] hover:text-ink aria-pressed:border-accent-fg aria-pressed:bg-accent/10 aria-pressed:text-accent-fg sm:min-h-12 sm:text-xs"
              >
                <span className="hidden tabular-nums sm:inline" aria-hidden="true">{item.index}</span>
                {chapters[index][locale]}
              </button>
            ))}
          </div>
        </div>

        <div ref={storyRef} className="lg:col-span-5">
          {showcaseBeats.map((item, index) => (
            <article
              key={item.id}
              id={`showcase-${item.id}`}
              aria-labelledby={`showcase-${item.id}-title`}
              className="showcase-chapter border-t border-hairline pt-5 pb-6 lg:pt-8 lg:pb-12"
            >
              <div className="lg:sticky lg:top-28">
                <p className="mb-4 flex items-center gap-3 font-mono text-xs text-accent-fg">
                  <span className="tabular-nums" aria-hidden="true">{item.index}</span>
                  <span className="h-px w-6 bg-hairline" aria-hidden="true" />
                  <span>{t(item.kicker, locale)}</span>
                </p>
                <h3
                  id={`showcase-${item.id}-title`}
                  className="max-w-md text-3xl leading-[1.12] font-semibold tracking-tight text-balance text-ink sm:text-4xl lg:text-[clamp(2.25rem,4vw,3.2rem)]"
                >
                  {t(item.title, locale)}
                </h3>
                <p className="mt-4 max-w-[44ch] text-base leading-relaxed text-muted sm:mt-5">{t(item.body, locale)}</p>
                <ul role="list" className="mt-4 flex flex-wrap gap-1.5">
                  {item.chips.map(chip => (
                    <li key={t(chip, 'en')} className="rounded border border-hairline bg-elevated px-2 py-1 font-mono text-[11px] text-muted">
                      {t(chip, locale)}
                    </li>
                  ))}
                </ul>
                {index === showcaseBeats.length - 1 && (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={event => {
                      event.currentTarget.focus({ preventScroll: true })
                      onOpenCaseStudy()
                    }}
                    className="mt-6 inline-flex min-h-10 items-center gap-2.5 text-left text-sm font-semibold text-accent-fg hover:underline"
                  >
                    {zh ? '查看 MotionTrack 完整项目详情' : 'Inspect full MotionTrack case study'}
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
