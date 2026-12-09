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

  return (
    <motion.article
      initial={{ y: 12 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, ease: EASE, delay: (order % 2) * 0.08 }}
      className="group relative flex flex-col border-b border-r border-hairline bg-paper p-6 focus-within:bg-elevated hover:bg-elevated sm:p-8"
    >
      {/* Accent edge — scales in on hover (transform only) */}
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-px origin-left bg-accent motion-safe:scale-x-0 motion-safe:transition-transform group-focus-within:scale-x-100 group-hover:scale-x-100"
      />

      <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-muted">
        <span>
          <span className="text-accent-fg">{project.index}</span>
          <span className="mx-2" aria-hidden="true">/</span>
          {t(project.category, locale)}
        </span>
      </div>

      <h3 className="mt-6 text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-[28px]">
        {title}
      </h3>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">{t(project.tagline, locale)}</p>

      {project.metrics.length > 0 && (
        <dl className="mt-7 grid grid-cols-2 gap-4 border-t border-hairline pt-5">
          {project.metrics.slice(0, 2).map((m) => (
            <div key={m.label.en} className="flex flex-col">
              <dt className="order-2 mt-0.5 text-xs text-muted">{t(m.label, locale)}</dt>
              <dd className="font-mono text-lg font-medium tabular-nums text-ink">{t(m.value, locale)}</dd>
            </div>
          ))}
        </dl>
      )}

      <ul role="list" className="mt-6 flex flex-wrap gap-1.5" aria-label={zh ? '技术栈' : 'Stack'}>
        {project.stack.slice(0, MAX_PILLS).map((s) => (
          <li
            key={t(s, 'en')}
            className="rounded border border-hairline px-2 py-0.5 font-mono text-[11px] text-muted"
          >
            {t(s, locale)}
          </li>
        ))}
        {extra > 0 && (
          <li className="rounded border border-hairline px-2 py-0.5 font-mono text-[11px] text-muted">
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
        className="mt-auto inline-flex min-h-6 items-center gap-2 self-start pt-8 text-left text-sm font-medium text-ink after:absolute after:inset-0"
      >
        {zh ? '查看项目详情' : 'Inspect case study'}
        <span className="sr-only"> · {title}</span>
        <ArrowRight
          size={15}
          strokeWidth={1.75}
          aria-hidden="true"
          className="text-accent-fg motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
        />
      </button>
    </motion.article>
  )
}

export function ProjectsSection({ locale, projects, onSelectProject }: ProjectsSectionProps) {
  const zh = locale === 'zh'

  return (
    <section id="projects" tabIndex={-1} aria-labelledby="projects-title" className="border-t border-hairline">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
        <motion.header
          initial={{ y: 12 }}
          whileInView={{ y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="mb-10 flex items-end justify-between gap-6 lg:mb-14"
        >
          <div>
            <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-accent-fg">
              02 // {zh ? '精选工程项目' : 'SELECTED ENGINEERING WORK'}
            </p>
            <h2 id="projects-title" className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {zh ? '项目' : 'Projects'}
            </h2>
          </div>
          <p className="hidden font-mono text-xs tabular-nums text-muted sm:block">
            {String(projects.length).padStart(2, '0')} {zh ? '个项目' : 'ENTRIES'}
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
