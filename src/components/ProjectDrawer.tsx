import { useRef, useState } from 'react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Rotate3d, X } from 'lucide-react'
import { OwnershipNote } from '@/components/OwnershipNote'
import { ProjectVideoPreview } from '@/components/ProjectVideoPreview'
import type { Project, SoundCue } from '@/types/portfolio'

type ProjectDrawerProps = {
  project: Project
  /** Every case study, in reading order: the footer pages through them without closing the sheet. */
  projects: Project[]
  closing?: boolean
  onClose: () => void
  onSelectProject: (project: Project) => void
  /** Closes the sheet, travels to the MotionTrack chapter and opens its exploded view. */
  onJumpTo3D?: () => void
  /** Tactile cues; the page decides whether anything is audible. */
  onSound?: (cue: SoundCue) => void
}

const EASE = [0.22, 1, 0.36, 1] as const
const PRESS = { type: 'spring', stiffness: 640, damping: 32 } as const

// The sheet slides in (CSS); its content settles a beat behind it. Position only, so nothing is
// ever invisible while it waits.
const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.12 } },
}
const rise: Variants = {
  hidden: { y: 16 },
  show: { y: 0, transition: { duration: 0.7, ease: EASE } },
}

// Paging to the other case study uses the ticket's slide: the old one slips out against the
// direction of travel and the new one arrives with it. Direction 0 is the first open, where the
// sheet's own slide-in does the work and the content must already be fully there.
const swap: Variants = {
  enter: (direction: number) => ({ opacity: direction === 0 ? 1 : 0, x: direction * 28 }),
  center: { opacity: 1, x: 0, transition: { duration: 0.38, ease: EASE } },
  exit: (direction: number) => ({ opacity: 0, x: direction * -20, transition: { duration: 0.15, ease: EASE } }),
}

/** "My Internship Notebook — Offline PWA & Java REST API" → the name, and what it is. */
function splitTitle(title: string) {
  const [name, ...rest] = title.split(/\s+[—–-]\s+/)
  return { name, descriptor: rest.join(' — ') }
}

const subhead = 'font-serif text-[1.5rem] leading-none tracking-[-0.01em] text-ink italic'

function StepButton({ project, direction, onClick }: {
  project: Project
  direction: 'previous' | 'next'
  onClick: () => void
}) {
  const next = direction === 'next'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group/step flex min-w-0 items-center gap-3 px-5 py-3.5 transition-colors duration-200 hover:bg-[var(--btn-ghost-bg)] sm:px-8 ${
        next ? 'flex-row-reverse text-right' : 'text-left'
      }`}
    >
      {next
        ? <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-300 ease-out group-hover/step:translate-x-1" />
        : <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-300 ease-out group-hover/step:-translate-x-1" />}
      <span className="min-w-0">
        <span className="block text-[12px] text-muted">{next ? 'Next project' : 'Previous project'}</span>
        <span className="block truncate font-serif text-[1.3rem] leading-tight text-ink">{splitTitle(project.title).name}</span>
      </span>
    </button>
  )
}

export function ProjectDrawer({ project, projects, closing = false, onClose, onSelectProject, onJumpTo3D, onSound }: ProjectDrawerProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [direction, setDirection] = useState(0)
  const { name, descriptor } = splitTitle(project.title)

  const index = Math.max(0, projects.findIndex(candidate => candidate.id === project.id))
  const previous = projects[index - 1]
  const next = projects[index + 1]
  const position = String(projects.length).padStart(2, '0')
  const teardown = project.id === 'motion-track' && onJumpTo3D

  function page(target: Project, step: 1 | -1) {
    if (closing) return
    setDirection(step)
    onSound?.('tick')
    onSelectProject(target)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-4 border-b border-hairline px-5 py-3.5 sm:px-8">
        <span className="font-mono text-[12px] tabular-nums text-ink">{project.index}</span>
        <span className="min-w-0 truncate text-[13px] text-muted">{project.category}</span>
        <motion.button
          data-initial-focus
          type="button"
          onClick={() => { if (!closing) onClose() }}
          whileTap={{ scale: 0.94 }}
          transition={PRESS}
          aria-label="Close project details"
          aria-keyshortcuts="Escape"
          className="nav-btn ml-auto shrink-0 gap-2 px-3.5"
        >
          Close
          <X size={15} strokeWidth={1.75} aria-hidden="true" />
        </motion.button>
      </div>

      <div
        ref={scrollRef}
        role="region"
        aria-label="Project details"
        tabIndex={0}
        data-lenis-prevent
        className="scrollbar-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-6 pb-12 focus-visible:outline-offset-[-3px] sm:px-8 sm:pt-8 sm:pb-16"
      >
        {/* The next case study starts at its own top: reset once the old one has left. */}
        <AnimatePresence
          mode="wait"
          custom={direction}
          onExitComplete={() => scrollRef.current?.scrollTo({ top: 0 })}
        >
          <motion.div
            key={project.id}
            custom={direction}
            variants={swap}
            initial="enter"
            animate="center"
            exit="exit"
          >
            <motion.div variants={stagger} initial="hidden" animate="show">
              {project.media && (
                <motion.div variants={rise}>
                  <ProjectVideoPreview
                    media={project.media}
                    variant="theater"
                    paused={closing}
                    label={`${name} showcase video`}
                  />
                </motion.div>
              )}

              <motion.div variants={rise} className="mt-10">
                <h2
                  id="project-drawer-title"
                  className="text-balance font-serif text-[clamp(2.5rem,1.9rem+2.6vw,3.75rem)] leading-[0.98] tracking-[-0.025em] text-ink"
                >
                  {name}
                </h2>
                {descriptor && (
                  <p className="mt-3 font-serif text-[1.5rem] leading-tight text-muted italic">{descriptor}</p>
                )}
              </motion.div>

              <motion.dl variants={rise} className="mt-8 grid grid-cols-2 border-y border-hairline">
                <div className="py-4 pr-4">
                  <dt className="text-[12.5px] text-muted">Role</dt>
                  <dd className="mt-1 text-pretty text-[14.5px] leading-snug font-medium text-ink">{project.role}</dd>
                </div>
                <div className="border-l border-hairline py-4 pl-5">
                  <dt className="text-[12.5px] text-muted">Period</dt>
                  <dd className="mt-1 font-mono text-[13px] leading-snug tabular-nums text-ink">{project.period}</dd>
                </div>
              </motion.dl>

              <motion.p variants={rise} className="mt-8 max-w-[62ch] text-pretty text-base leading-[1.75] text-ink">
                {project.myOwnership ? project.tagline : project.summary}
              </motion.p>

              {project.myOwnership && (
                <motion.section variants={rise} className="mt-10" aria-labelledby="project-ownership-title">
                  <h3 id="project-ownership-title" className={`${subhead} mb-5`}>What I built</h3>
                  <OwnershipNote ownership={project.myOwnership} />
                </motion.section>
              )}

              {project.metrics.length > 0 && (
                <motion.section variants={rise} className="mt-12" aria-labelledby="project-metrics-title">
                  <h3 id="project-metrics-title" className={subhead}>Metrics</h3>
                  <dl className="mt-5 grid grid-cols-2 border-t border-hairline sm:grid-cols-4">
                    {project.metrics.map((metric, metricIndex) => (
                      <div
                        key={metric.label}
                        className={`flex min-w-0 flex-col-reverse justify-end gap-2 border-b border-hairline py-5 sm:border-b-0 sm:pr-4 ${
                          metricIndex % 2 === 1 ? 'border-l pl-5 sm:pl-5' : 'pr-4'
                        } ${metricIndex > 0 ? 'sm:border-l sm:pl-5' : ''}`}
                      >
                        <dt className="text-[12px] leading-snug text-muted">{metric.label}</dt>
                        <dd className="break-words font-serif text-[1.875rem] leading-none tracking-[-0.02em] text-ink">
                          {metric.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </motion.section>
              )}

              {project.highlights.length > 0 && (
                <motion.section variants={rise} className="mt-12" aria-labelledby="project-highlights-title">
                  <h3 id="project-highlights-title" className={subhead}>Highlights</h3>
                  <ul role="list" className="mt-5 divide-y divide-hairline border-t border-hairline">
                    {project.highlights.map(highlight => (
                      <li key={highlight} className="flex gap-4 py-4">
                        {/* A short printed dash: these are findings, not steps, so nothing is numbered */}
                        <span aria-hidden="true" className="mt-[0.82em] h-px w-3.5 shrink-0 bg-accent" />
                        <span className="text-pretty text-[15px] leading-[1.7] text-ink">{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </motion.section>
              )}

              <motion.section variants={rise} className="mt-12" aria-labelledby="project-stack-title">
                <h3 id="project-stack-title" className={subhead}>Stack</h3>
                <p className="mt-5 max-w-[56ch] border-t border-hairline pt-4 font-mono text-[12.5px] leading-[2] text-muted">
                  {project.stack.join(', ')}
                </p>
              </motion.section>

              {(project.links.length > 0 || teardown) && (
                <motion.div variants={rise} className="mt-12 flex flex-wrap gap-3">
                  {project.links.map((link, linkIndex) => (
                    <a
                      key={link.href}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`btn group/link ${linkIndex === 0 ? 'btn-primary' : 'btn-outline'}`}
                    >
                      {link.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                      <ArrowUpRight
                        size={15}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="transition-transform duration-300 ease-out group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
                      />
                    </a>
                  ))}
                  {teardown && (
                    <button
                      type="button"
                      data-cursor="OPEN"
                      onClick={() => {
                        if (closing) return
                        onSound?.('tick')
                        teardown()
                      }}
                      className="btn btn-outline"
                    >
                      Explore live 3D model
                      <span className="sr-only"> (closes this drawer and opens the 3D showcase)</span>
                      <Rotate3d size={15} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>

      {projects.length > 1 && (
        <nav
          aria-label="Browse projects"
          className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] border-t border-hairline"
        >
          {previous ? <StepButton project={previous} direction="previous" onClick={() => page(previous, -1)} /> : <span />}
          <p aria-hidden="true" className="grid place-items-center px-2 font-mono text-[11px] tabular-nums text-muted sm:px-4">
            {project.index} / {position}
          </p>
          {next ? <StepButton project={next} direction="next" onClick={() => page(next, 1)} /> : <span />}
        </nav>
      )}

      {/* Announces the new case study after paging; silent on first open (the dialog is already labelled). */}
      <p role="status" className="sr-only">
        Now showing {name}, project {index + 1} of {projects.length}.
      </p>
    </div>
  )
}
