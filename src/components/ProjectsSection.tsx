import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { t } from '@/data/portfolio'
import { ProjectVideoPreview } from '@/components/ProjectVideoPreview'
import type { Locale, Project } from '@/types/portfolio'

type ProjectsSectionProps = {
  locale: Locale
  projects: Project[]
  onSelectProject: (project: Project) => void
  /** True while a dialog covers the page, so previews rest instead of playing behind it. */
  paused?: boolean
}

const EASE = [0.22, 1, 0.36, 1] as const
// Critically damped springs: crisp arrival, no wobble.
const SPRING = { type: 'spring', stiffness: 520, damping: 44 } as const
const LIFT = { type: 'spring', stiffness: 360, damping: 30 } as const
// Reveals shift position and scale only (never opacity), so content can't get stuck invisible.
const VIEWPORT = { once: true, amount: 0.1 } as const
const MAX_PILLS = 6

function useCanHover() {
  const [canHover, setCanHover] = useState(
    () => window.matchMedia('(hover: hover) and (pointer: fine)').matches,
  )
  useEffect(() => {
    const query = window.matchMedia('(hover: hover) and (pointer: fine)')
    const update = () => setCanHover(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return canHover
}

function ProjectCard({
  project,
  locale,
  order,
  paused,
  canHover,
  touchActive,
  onTouchInViewChange,
  onFocusChange,
  onSelect,
}: {
  project: Project
  locale: Locale
  order: number
  paused: boolean
  canHover: boolean
  touchActive: boolean
  onTouchInViewChange: (id: string, visible: boolean) => void
  onFocusChange: (id: string, focused: boolean) => void
  onSelect: (project: Project) => void
}) {
  const zh = locale === 'zh'
  const title = t(project.shortTitle, locale) || t(project.title, locale)
  const extra = project.stack.length - MAX_PILLS
  const cardRef = useRef<HTMLElement>(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const inView = useInView(cardRef, { amount: 0.55 })
  // Pointer hover (mouse/pen only) or keyboard focus: both get the same feedback.
  const active = hovered || focused

  useEffect(() => {
    if (canHover || !project.media) return
    onTouchInViewChange(project.id, inView)
    return () => {
      if (inView) onTouchInViewChange(project.id, false)
    }
  }, [canHover, inView, onTouchInViewChange, project.id, project.media])

  // On desktop (fine pointer + hover), only decode/play on hover or keyboard focus.
  // On touch devices, auto-play the single active in-view card.
  const playing = !paused && (canHover ? active : (active || touchActive))

  // The glow follows the cursor through two custom properties: no state, no re-render.
  function track(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch') return
    const card = cardRef.current
    if (!card) return
    const bounds = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${event.clientX - bounds.left}px`)
    card.style.setProperty('--my', `${event.clientY - bounds.top}px`)
  }

  return (
    <motion.div
      data-reveal
      initial={{ y: 36, scale: 0.97 }}
      whileInView={{ y: 0, scale: 1 }}
      viewport={VIEWPORT}
      transition={{ type: 'spring', stiffness: 170, damping: 26, mass: 0.9, delay: (order % 2) * 0.1 }}
      className="h-full"
    >
      <motion.article
        ref={cardRef}
        whileHover={{ y: -4 }}
        transition={LIFT}
        onHoverStart={() => setHovered(true)}
        onHoverEnd={() => setHovered(false)}
        onPointerMove={track}
        onFocus={event => {
          const next = event.target.matches(':focus-visible')
          setFocused(next)
          onFocusChange(project.id, next)
        }}
        onBlur={() => {
          setFocused(false)
          onFocusChange(project.id, false)
        }}
        className="group surface surface--lift spotlight relative flex h-full flex-col rounded-2xl p-2 [--card-radius:var(--radius-2xl)]"
      >
        {project.media && (
          <ProjectVideoPreview media={project.media} locale={locale} variant="card" active={playing} />
        )}

        <div className="flex flex-1 flex-col px-4 pt-5 pb-3 sm:px-5">
          <p className="kicker kicker--quiet" data-index={project.index}>
            {t(project.category, locale)}
          </p>

          <h3 className="mt-5 text-heading font-semibold tracking-title text-ink">{title}</h3>
          <p className="mt-2.5 max-w-md text-pretty text-[15px] leading-relaxed text-muted">{t(project.tagline, locale)}</p>

          {project.metrics.length > 0 && (
            <dl className="mt-6 grid grid-cols-2 gap-2.5">
              {project.metrics.slice(0, 2).map(m => (
                <div key={m.label.en} className="surface-inset flex min-w-0 flex-col rounded-xl px-3.5 py-3">
                  <dt className="order-2 mt-0.5 text-meta leading-snug text-muted">{t(m.label, locale)}</dt>
                  <dd className="font-mono text-lg font-medium tabular-nums text-ink">{t(m.value, locale)}</dd>
                </div>
              ))}
            </dl>
          )}

          <ul role="list" className="mt-5 flex flex-wrap gap-1.5" aria-label={zh ? '技术栈' : 'Stack'}>
            {project.stack.slice(0, MAX_PILLS).map(s => (
              <li key={t(s, 'en')} className="chip">
                {t(s, locale)}
              </li>
            ))}
            {extra > 0 && (
              <li className="chip tabular-nums">
                <span aria-hidden="true">+{extra}</span>
                <span className="sr-only">{zh ? `另有 ${extra} 项技术` : `${extra} more technologies`}</span>
              </li>
            )}
          </ul>

          <button
            type="button"
            aria-haspopup="dialog"
            onClick={event => {
              event.currentTarget.focus({ preventScroll: true })
              onSelect(project)
            }}
            className="card-link mt-auto inline-flex min-h-6 items-center gap-2 self-start pt-7 text-left text-sm font-medium text-ink"
          >
            {zh ? '查看项目详情' : 'Inspect case study'}
            <span className="sr-only"> · {title}</span>
            <motion.span
              aria-hidden="true"
              animate={{ x: active ? 5 : 0 }}
              transition={SPRING}
              className="inline-flex text-accent-fg"
            >
              <ArrowRight size={15} strokeWidth={1.75} />
            </motion.span>
          </button>
        </div>
      </motion.article>
    </motion.div>
  )
}

export function ProjectsSection({ locale, projects, onSelectProject, paused = false }: ProjectsSectionProps) {
  const zh = locale === 'zh'
  const sectionRef = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [touchVisibleIds, setTouchVisibleIds] = useState<string[]>([])
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const handleTouchInViewChange = useCallback((id: string, visible: boolean) => {
    setTouchVisibleIds(current => {
      if (visible) {
        if (current.at(-1) === id) return current
        return [...current.filter(item => item !== id), id]
      }
      if (!current.includes(id)) return current
      return current.filter(item => item !== id)
    })
  }, [])
  const handleFocusChange = useCallback((id: string, focused: boolean) => {
    setFocusedId(current => (focused ? id : current === id ? null : current))
  }, [])
  const touchActiveId = !canHover && focusedId === null ? (touchVisibleIds.at(-1) ?? null) : null
  // The studio light drifts a little slower than the page: a quiet cue for depth.
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start end', 'end start'] })
  const washY = useTransform(scrollYProgress, [0, 1], [-48, 48])

  return (
    <section
      ref={sectionRef}
      id="projects"
      tabIndex={-1}
      aria-labelledby="projects-title"
      className="relative isolate overflow-x-clip"
    >
      <motion.div
        aria-hidden="true"
        style={reduced ? undefined : { y: washY }}
        className="wash-projects pointer-events-none absolute inset-x-0 -top-24 -bottom-24 -z-10"
      />

      <div className="mx-auto max-w-6xl px-5 pt-20 pb-20 sm:px-8 lg:pt-28 lg:pb-28">
        <motion.header
          data-reveal
          initial={{ y: 20 }}
          whileInView={{ y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.8, ease: EASE }}
          className="section-head"
        >
          <div>
            <h2 id="projects-title" className="text-balance text-title font-semibold tracking-title text-ink">
              {zh ? '项目' : 'Projects'}
            </h2>
            <p className="mt-3 max-w-xl text-pretty text-lead font-medium text-muted">
              {zh ? '精选工程项目' : 'Selected engineering work'}
            </p>
          </div>
          <p className="hidden font-mono text-meta tabular-nums text-muted sm:block">
            {String(projects.length).padStart(2, '0')} {zh ? '个项目' : 'projects'}
          </p>
        </motion.header>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8">
          {projects.map((project, i) => (
            <ProjectCard
              key={project.id}
              project={project}
              locale={locale}
              order={i}
              paused={paused}
              canHover={canHover}
              touchActive={touchActiveId === project.id}
              onTouchInViewChange={handleTouchInViewChange}
              onFocusChange={handleFocusChange}
              onSelect={onSelectProject}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
