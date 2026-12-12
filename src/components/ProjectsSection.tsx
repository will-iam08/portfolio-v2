import { useCallback, useEffect, useRef, useState } from 'react'
import { useInView } from 'motion/react'
import { ArrowRight, ArrowUp } from 'lucide-react'
import { OwnershipNote } from '@/components/OwnershipNote'
import { ProjectVideoPreview } from '@/components/ProjectVideoPreview'
import type { Project } from '@/types/portfolio'

type ProjectsSectionProps = {
  projects: Project[]
  onSelectProject: (project: Project) => void
  /** Travels back up to the interactive 3D workbench and opens its exploded view. */
  onJumpTo3D?: () => void
  /** True while a dialog covers the page, so previews rest instead of playing behind it. */
  paused?: boolean
}

const MAX_STACK = 7

/** "My Internship Notebook — Offline PWA & Java REST API" → the name, and what it is. */
function splitTitle(title: string) {
  const [name, ...rest] = title.split(/\s+[—–-]\s+/)
  return { name, descriptor: rest.join(' — ') }
}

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

/**
 * One project, laid out like a spread in a monograph: a running head, a framed plate, and a column
 * of type. The second spread is mirrored so the page keeps its balance as you read down it.
 */
function ProjectSpread({
  project,
  mirrored,
  paused,
  canHover,
  touchActive,
  onTouchInViewChange,
  onFocusChange,
  onSelect,
  onJumpTo3D,
}: {
  project: Project
  mirrored: boolean
  paused: boolean
  canHover: boolean
  touchActive: boolean
  onTouchInViewChange: (id: string, visible: boolean) => void
  onFocusChange: (id: string, focused: boolean) => void
  onSelect: (project: Project) => void
  onJumpTo3D?: () => void
}) {
  const { name, descriptor } = splitTitle(project.title)
  const plateColumn = mirrored ? 'lg:col-span-7 lg:col-start-6' : 'lg:col-span-7 lg:col-start-1'
  const plateRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const inView = useInView(plateRef, { amount: 0.55 })
  // Pointer hover (mouse/pen only) or keyboard focus: both get the same feedback.
  const active = hovered || focused
  const shownStack = project.stack.slice(0, MAX_STACK)
  const extra = project.stack.length - shownStack.length

  useEffect(() => {
    if (canHover || !project.media) return
    onTouchInViewChange(project.id, inView)
    return () => {
      if (inView) onTouchInViewChange(project.id, false)
    }
  }, [canHover, inView, onTouchInViewChange, project.id, project.media])

  // On desktop (fine pointer + hover), only decode and play on hover or keyboard focus.
  // On touch devices, play the single card that is in view.
  const playing = !paused && (canHover ? active : (active || touchActive))

  function open() {
    // Focus the button first, so closing the drawer hands focus back to a real control.
    buttonRef.current?.focus({ preventScroll: true })
    onSelect(project)
  }

  return (
    <article
      aria-labelledby={`${project.id}-title`}
      className="group/spread"
      onPointerEnter={event => {
        if (event.pointerType !== 'touch') setHovered(true)
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={event => {
        const next = event.target.matches(':focus-visible')
        setFocused(next)
        onFocusChange(project.id, next)
      }}
      onBlur={() => {
        setFocused(false)
        onFocusChange(project.id, false)
      }}
    >
      {/* Running head: the one place a heavy rule is spent */}
      <header className="flex items-baseline gap-4 border-t border-ink pt-4">
        <span className="font-mono text-[12px] tabular-nums text-ink">{project.index}</span>
        <span className="text-[13px] text-muted">{project.category}</span>
        <span className="ml-auto font-mono text-[12px] tabular-nums text-muted">{project.period}</span>
      </header>

      <div className="mt-8 grid gap-x-12 gap-y-7 lg:mt-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
        {project.media && (
          <figure className={`m-0 min-w-0 lg:row-start-1 ${plateColumn}`}>
            {/* The plate is a mouse and touch target only: the button beside it is the keyboard route. */}
            <div ref={plateRef} className="plate cursor-pointer" onClick={open}>
              <ProjectVideoPreview media={project.media} variant="card" active={playing} />
            </div>
            <figcaption className="mt-3.5 max-w-[56ch] text-pretty font-serif text-[1.0625rem] leading-snug text-muted italic">
              {project.media.caption}
            </figcaption>
          </figure>
        )}

        <div className={`contents min-w-0 lg:block lg:row-start-1 ${
          project.media ? 'lg:col-span-5 lg:row-span-2' : 'lg:col-span-12'
        } ${mirrored ? 'lg:col-start-1' : ''}`}>
          <div>
            <h3
              id={`${project.id}-title`}
              className="text-balance font-serif text-feature tracking-[-0.025em] text-ink"
            >
              {name}
            </h3>
            {descriptor && (
              <p className="mt-3 font-serif text-[clamp(1.25rem,1.05rem+0.7vw,1.625rem)] leading-tight text-muted italic">
                {descriptor}
              </p>
            )}
            <p className="mt-5 max-w-[44ch] text-pretty text-[15.5px] leading-[1.7] text-muted">{project.tagline}</p>
            {project.myOwnership && (
              <div className="mt-6">
                <OwnershipNote ownership={project.myOwnership} preview={project.summary} />
              </div>
            )}
          </div>

          <p className="order-last max-w-[44ch] font-mono text-[12px] leading-[1.9] text-muted lg:mt-6">
            <span className="sr-only">Stack: </span>
            {shownStack.join(', ')}
            {extra > 0 && `, +${extra} more`}
          </p>

          <div className="order-last flex flex-wrap items-center gap-x-8 gap-y-4 self-start lg:mt-8">
            <button
              ref={buttonRef}
              type="button"
              aria-haspopup="dialog"
              data-cursor="OPEN"
              onClick={open}
              className="btn btn-outline group/btn"
            >
              Check out this project
              <span className="sr-only"> — {name}</span>
              <ArrowRight
                size={15}
                strokeWidth={1.75}
                aria-hidden="true"
                className="transition-transform duration-300 ease-out group-hover/btn:translate-x-1"
              />
            </button>

            {/* MotionTrack has a live workbench of its own, a chapter above: a quiet way back up to it. */}
            {project.id === 'motion-track' && onJumpTo3D && (
              <button
                type="button"
                data-cursor="OPEN"
                onClick={onJumpTo3D}
                className="link-rule group/three inline-flex items-center gap-1.5 text-[15px] font-medium text-ink"
              >
                Explore in 3D
                <span className="sr-only"> (scrolls up to the MotionTrack 3D chapter)</span>
                <ArrowUp
                  size={14}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="text-muted transition-transform duration-300 ease-out group-hover/three:-translate-y-0.5"
                />
              </button>
            )}
          </div>
        </div>

        {/* The numbers sit beneath the plate on a spread, after the ownership note on a phone. */}
        {project.metrics.length > 0 && (
          <dl className={`grid grid-cols-2 self-start border-y border-hairline lg:row-start-2 ${project.media ? plateColumn : 'lg:col-span-12'}`}>
            {project.metrics.slice(0, 2).map((metric, index) => (
              <div
                key={metric.label}
                className={`flex min-w-0 flex-col-reverse justify-end gap-2 py-5 ${index === 0 ? 'pr-5' : 'border-l border-hairline pl-5'}`}
              >
                <dt className="text-[12.5px] leading-snug text-muted">{metric.label}</dt>
                <dd className="break-words font-serif text-[clamp(1.875rem,1.4rem+1.3vw,2.5rem)] leading-none tracking-[-0.02em] text-ink">
                  {metric.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </article>
  )
}

export function ProjectsSection({ projects, onSelectProject, onJumpTo3D, paused = false }: ProjectsSectionProps) {
  const canHover = useCanHover()
  const [touchVisibleIds, setTouchVisibleIds] = useState<string[]>([])
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [touchScrollSettled, setTouchScrollSettled] = useState(true)

  // On touch devices, wait until scrolling pauses briefly before starting inline H.264 video
  // decoding so flicking past Projects stays locked at 60/120fps without decoder spikes.
  useEffect(() => {
    if (canHover) return
    let timer = 0
    let settled = true
    function onScroll() {
      if (settled) {
        settled = false
        setTouchScrollSettled(false)
      }
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        settled = true
        setTouchScrollSettled(true)
      }, 280)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
    }
  }, [canHover])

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
  const touchActiveId = !canHover && touchScrollSettled && focusedId === null ? (touchVisibleIds.at(-1) ?? null) : null

  return (
    <section id="projects" tabIndex={-1} aria-labelledby="projects-title" className="relative">
      <div className="mx-auto max-w-[84rem] px-5 pt-24 pb-24 sm:px-8 lg:px-12 lg:pt-36 lg:pb-36">
        <header className="grid items-end gap-5 lg:grid-cols-12">
          <h2 id="projects-title" className="font-serif text-display tracking-[-0.03em] text-ink lg:col-span-8">
            Projects
          </h2>
          <p className="max-w-[30ch] text-balance text-[15px] leading-relaxed text-muted lg:col-span-4 lg:pb-3">
            Selected engineering work, from firmware to full stack.
          </p>
        </header>

        <div className="mt-14 space-y-24 lg:mt-20 lg:space-y-36">
          {projects.map((project, index) => (
            <ProjectSpread
              key={project.id}
              project={project}
              mirrored={index % 2 === 1}
              paused={paused}
              canHover={canHover}
              touchActive={touchActiveId === project.id}
              onTouchInViewChange={handleTouchInViewChange}
              onFocusChange={handleFocusChange}
              onSelect={onSelectProject}
              onJumpTo3D={onJumpTo3D}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
