import { useEffect, useRef } from 'react'
import { manifestoBeats } from '@/data/portfolio'
import type { Theme } from '@/types/portfolio'

const beatCount = manifestoBeats.length
const fadeWidth = 0.18

function ease(value: number) {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

function runway(section: HTMLElement, stage: HTMLElement) {
  return Math.max(1, section.offsetHeight - stage.offsetHeight)
}

export function ScrollManifesto({ theme, scrollTo }: { theme: Theme; scrollTo: (top: number) => void }) {
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const section = sectionRef.current!
    const stage = stageRef.current!
    const beats = stage.querySelectorAll<HTMLElement>('[data-manifesto-beat]')
    const buttons = stage.querySelectorAll<HTMLButtonElement>('[data-manifesto-index]')
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let visible = false
    let span = runway(section, stage)
    let lastProgress = -1
    let active = 0

    function paint() {
      frame = 0
      if (!visible || motion.matches) return
      const progress = Math.max(0, Math.min(1, -section.getBoundingClientRect().top / span))
      if (progress === lastProgress) return
      lastProgress = progress

      const position = progress * beatCount
      const next = Math.min(beatCount - 1, Math.floor(position))
      stage.style.setProperty('--manifesto-progress', String(progress))
      beats.forEach((beat, index) => {
        const enter = index === 0 ? 1 : ease((position - index + fadeWidth) / (2 * fadeWidth))
        const exit = index === beatCount - 1 ? 0 : ease((position - index - 1 + fadeWidth) / (2 * fadeWidth))
        beat.style.setProperty('--beat-opacity', String(enter * (1 - exit)))
        beat.style.setProperty('--beat-offset', `${(1 - enter - exit) * 24}px`)
      })

      if (next !== active) {
        beats[active].dataset.active = 'false'
        buttons[active].removeAttribute('aria-current')
        beats[next].dataset.active = 'true'
        buttons[next].setAttribute('aria-current', 'step')
        active = next
      }
    }

    function schedule() {
      if (visible && !motion.matches && !frame) frame = requestAnimationFrame(paint)
    }

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) schedule()
      else {
        cancelAnimationFrame(frame)
        frame = 0
      }
    })
    const resize = new ResizeObserver(() => {
      span = runway(section, stage)
      schedule()
    })

    intersection.observe(stage)
    resize.observe(section)
    resize.observe(stage)
    window.addEventListener('scroll', schedule, { passive: true })
    motion.addEventListener('change', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      motion.removeEventListener('change', schedule)
      intersection.disconnect()
      resize.disconnect()
    }
  }, [])

  function selectBeat(index: number) {
    const section = sectionRef.current!
    const stage = stageRef.current!
    const start = window.scrollY + section.getBoundingClientRect().top
    scrollTo(start + runway(section, stage) * (index + 0.5) / beatCount)
  }

  return (
    <section
      ref={sectionRef}
      id="intro"
      tabIndex={-1}
      aria-label="Intro"
      data-theme={theme}
      className="relative bg-[var(--paper)] text-[var(--ink)] motion-safe:min-h-[220vh] md:motion-safe:min-h-[270vh]"
    >
      <div
        ref={stageRef}
        className="relative flex transition-none motion-safe:sticky motion-safe:top-0 motion-safe:h-[100dvh] motion-safe:items-center motion-safe:pt-[var(--nav-height,4rem)] motion-safe:pb-12"
      >
        <div className="mx-auto grid w-full max-w-[82rem] px-5 sm:px-8 lg:px-16 motion-reduce:py-8">
          {manifestoBeats.map((beat, index) => (
            <article
              key={beat.id}
              id={`intro-${beat.id}`}
              data-manifesto-beat
              data-active={index === 0}
              className={`min-w-0 transition-none motion-safe:col-start-1 motion-safe:row-start-1 motion-safe:self-center motion-safe:[transform:translate3d(0,var(--beat-offset,0px),0)] motion-safe:will-change-[opacity,transform] motion-safe:data-[active=false]:pointer-events-none motion-reduce:border-t motion-reduce:border-[var(--hairline)] motion-reduce:py-10 ${index === 0
                ? 'motion-safe:opacity-[var(--beat-opacity,1)]'
                : 'motion-safe:opacity-[var(--beat-opacity,0)]'}`}
            >
              <p className="font-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">{beat.kicker}</p>
              <h2 className="mt-3 font-serif text-[clamp(2.75rem,7.5vw,7.75rem)] leading-[0.9] font-normal tracking-[-0.02em] text-balance sm:mt-5 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:text-[clamp(1.75rem,7.25vh,3.25rem)]">
                {beat.headline}{' '}
                <em className="block text-[var(--accent-fg)]">{beat.emphasis}</em>
              </h2>
              <p className="mt-4 max-w-[53ch] font-sans text-sm leading-relaxed text-pretty text-[var(--muted)] sm:mt-6 sm:text-base [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:text-xs">
                {beat.body}
              </p>
              {beat.stats && (
                <dl className="mt-5 grid max-w-3xl grid-cols-4 divide-x divide-[var(--hairline)] border-y border-[var(--hairline)] sm:mt-7 [@media(max-height:520px)]:mt-3">
                  {beat.stats.map(stat => (
                    <div key={stat.label} className="flex min-w-0 flex-col-reverse justify-end gap-1 px-1.5 py-2.5 first:pl-0 last:pr-0 sm:gap-2 sm:p-4 [@media(max-height:520px)]:py-1.5">
                      <dt className="font-sans text-[10px] leading-snug text-[var(--muted)] sm:text-xs">{stat.label}</dt>
                      <dd className="font-mono text-[clamp(0.6875rem,2.9vw,1.375rem)] leading-tight font-medium tabular-nums">{stat.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </article>
          ))}
        </div>
        <nav
          aria-label="Intro chapters"
          className="absolute inset-x-0 bottom-0 motion-reduce:hidden"
        >
          <div aria-hidden="true" className="h-px bg-[var(--hairline)]">
            <div
              className="size-full origin-left bg-[var(--accent)] will-change-transform"
              style={{ transform: 'scaleX(var(--manifesto-progress, 0))' }}
            />
          </div>
          <div className="mx-auto flex max-w-[82rem] items-center gap-1 px-4 font-mono text-xs tabular-nums sm:px-7 lg:px-15">
            {manifestoBeats.map((beat, index) => (
              <button
                key={beat.id}
                type="button"
                data-manifesto-index
                aria-label={beat.kicker}
                aria-controls={`intro-${beat.id}`}
                aria-current={index === 0 ? 'step' : undefined}
                onClick={() => selectBeat(index)}
                className="min-h-11 min-w-11 text-[var(--muted)] hover:text-[var(--accent-fg)] aria-[current=step]:text-[var(--accent-fg)]"
              >
                {beat.index}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </section>
  )
}

export default ScrollManifesto
