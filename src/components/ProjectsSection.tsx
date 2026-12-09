import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { t } from '@/data/portfolio'
import type { Locale, Project } from '@/types/portfolio'

type ProjectsSectionProps = {
  locale: Locale
  projects: Project[]
  onSelectProject: (project: Project) => void
}

const EASE = [0.22, 1, 0.36, 1] as const
// Critically damped springs: crisp arrival, no wobble.
const SPRING = { type: 'spring', stiffness: 520, damping: 44 } as const
// Reveals shift position only (never opacity), so content can't get stuck invisible.
const VIEWPORT = { once: true, amount: 0.12 } as const
const MAX_PILLS = 6

function ProjectCard({
  project,
  locale,
  order,
  onSelect,
}: {
  project: Project
  locale: Locale
  order: number
  onSelect: (project: Project) => void
}) {
  const zh = locale === 'zh'
  const title = t(project.shortTitle, locale) || t(project.title, locale)
  const extra = project.stack.length - MAX_PILLS
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  // Pointer hover (mouse/pen only) or keyboard focus: both get the same feedback.
  const active = hovered || focused

  return (
    <motion.article
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onFocus={event => setFocused(event.target.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
      className="relative flex flex-col border-b border-r border-hairline bg-paper transition-colors duration-300 hover:bg-elevated has-[:focus-visible]:bg-elevated"
    >
      {/* Accent edge: sweeps in from the left over the hairline (transform only) */}
      <motion.span
        aria-hidden
        initial={false}
        animate={{ scaleX: active ? 1 : 0 }}
        transition={active ? SPRING : { duration: 0.22, ease: EASE }}
        className="pointer-events-none absolute inset-x-0 -top-px h-px origin-left bg-accent"
      />

      {/* The hairline lattice never moves: only the content settles into its cell. */}
      <motion.div
        data-reveal
        initial={{ y: 18 }}
        whileInView={{ y: 0 }}
        viewport={VIEWPORT}
        transition={{ duration: 0.75, ease: EASE, delay: (order % 2) * 0.08 }}
        className="flex flex-1 flex-col p-6 sm:p-8"
      >
        <p className="kicker kicker--quiet" data-index={project.index}>
          {t(project.category, locale)}
        </p>

        <h3 className="mt-7 text-heading font-semibold tracking-title text-ink">{title}</h3>
        <p className="mt-3 max-w-md text-pretty text-[15px] leading-relaxed text-muted">{t(project.tagline, locale)}</p>

        {project.metrics.length > 0 && (
          <dl className="mt-7 grid grid-cols-2 gap-4 border-t border-hairline pt-5">
            {project.metrics.slice(0, 2).map((m) => (
              <div key={m.label.en} className="flex min-w-0 flex-col">
                <dt className="order-2 mt-0.5 text-meta text-muted">{t(m.label, locale)}</dt>
                <dd className="font-mono text-lg font-medium tabular-nums text-ink">{t(m.value, locale)}</dd>
              </div>
            ))}
          </dl>
        )}

        <ul role="list" className="mt-6 flex flex-wrap gap-1.5" aria-label={zh ? '技术栈' : 'Stack'}>
          {project.stack.slice(0, MAX_PILLS).map((s) => (
            <li
              key={t(s, 'en')}
              className="rounded border border-hairline px-2 py-0.5 font-mono text-meta text-muted"
            >
              {t(s, locale)}
            </li>
          ))}
          {extra > 0 && (
            <li className="rounded border border-hairline px-2 py-0.5 font-mono text-meta tabular-nums text-muted">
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
          className="card-link mt-auto inline-flex min-h-6 items-center gap-2 self-start pt-8 text-left text-sm font-medium text-ink"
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
      </motion.div>
    </motion.article>
  )
}

export function ProjectsSection({ locale, projects, onSelectProject }: ProjectsSectionProps) {
  const zh = locale === 'zh'

  return (
    <section id="projects" tabIndex={-1} aria-labelledby="projects-title">
      <div className="mx-auto max-w-6xl px-5 pb-14 sm:px-8 lg:pb-20">
        <motion.header
          data-reveal
          initial={{ y: 14 }}
          whileInView={{ y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.7, ease: EASE }}
          className="folio"
        >
          <div>
            <p className="kicker" data-index="02">
              {zh ? '精选工程项目' : 'Selected engineering work'}
            </p>
            <h2 id="projects-title" className="mt-3 text-balance text-title font-semibold tracking-title text-ink">
              {zh ? '项目' : 'Projects'}
            </h2>
          </div>
          <p className="hidden font-mono text-meta tabular-nums text-muted sm:block">
            {String(projects.length).padStart(2, '0')} {zh ? '个项目' : 'projects'}
          </p>
        </motion.header>

        <div className="grid grid-cols-1 border-l border-t border-hairline md:grid-cols-2">
          {projects.map((project, i) => (
            <ProjectCard
              key={project.id}
              project={project}
              locale={locale}
              order={i}
              onSelect={onSelectProject}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
