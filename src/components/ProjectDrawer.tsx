import { motion, type Variants } from 'motion/react'
import { ArrowUpRight, X } from 'lucide-react'
import { t } from '@/data/portfolio'
import type { Locale, Project } from '@/types/portfolio'

const EASE = [0.22, 1, 0.36, 1] as const
const SPRING = { type: 'spring', stiffness: 520, damping: 40 } as const
const PRESS = { type: 'spring', stiffness: 640, damping: 32 } as const

// The drawer slides in (CSS); its content settles a beat behind it. Transform only.
const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.08 } },
}
const rise: Variants = {
  hidden: { y: 14 },
  show: { y: 0, transition: { duration: 0.6, ease: EASE } },
}
const arrow: Variants = {
  hover: { x: 2, y: -2 },
}

export function ProjectDrawer({ project, locale, onClose }: {
  project: Project
  locale: Locale
  onClose: () => void
}) {
  const zh = locale === 'zh'

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-hairline px-6 py-4 sm:px-8">
        <p className="kicker kicker--quiet" data-index={project.index}>
          {t(project.category, locale)}
        </p>
        <button
          data-initial-focus
          type="button"
          onClick={onClose}
          aria-label={zh ? '关闭项目详情' : 'Close case study'}
          aria-keyshortcuts="Escape"
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border border-hairline px-2.5 font-mono text-meta text-muted transition-colors duration-200 hover:border-ink/30 hover:text-ink"
        >
          {zh ? '关闭' : 'Close'}
          <X size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div
        key={project.id}
        role="region"
        aria-label={zh ? '项目详情内容' : 'Case study content'}
        tabIndex={0}
        data-lenis-prevent
        className="scrollbar-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-8 focus-visible:outline-offset-[-3px] sm:px-8 sm:py-10"
      >
        <motion.div variants={stagger} initial="hidden" animate="show">
          <motion.div variants={rise}>
            <h2
              id="project-drawer-title"
              className="text-balance text-[clamp(1.875rem,1.5rem+1.4vw,2.375rem)] leading-[1.12] font-semibold tracking-title text-ink"
            >
              {t(project.title, locale)}
            </h2>
            <p className="mt-4 text-pretty text-base text-muted">{t(project.tagline, locale)}</p>
          </motion.div>

          <motion.dl variants={rise} className="mt-8 grid grid-cols-2 border-y border-hairline">
            <div className="border-r border-hairline py-4 pr-4">
              <dt className="font-mono text-meta text-muted">{zh ? '角色' : 'Role'}</dt>
              <dd className="mt-1 text-pretty text-sm text-ink">{t(project.role, locale)}</dd>
            </div>
            <div className="py-4 pl-5">
              <dt className="font-mono text-meta text-muted">{zh ? '时间' : 'Period'}</dt>
              <dd className="mt-1 text-sm tabular-nums text-ink">{t(project.period, locale)}</dd>
            </div>
          </motion.dl>

          <motion.p variants={rise} className="mt-8 text-pretty text-base leading-relaxed text-ink">
            {t(project.summary, locale)}
          </motion.p>

          {project.metrics.length > 0 && (
            <motion.section variants={rise} className="mt-10" aria-labelledby="project-metrics-title">
              <h3 id="project-metrics-title" className="font-mono text-meta text-muted">
                {zh ? '关键指标' : 'Metrics'}
              </h3>
              <dl className="mt-4 grid grid-cols-2 border-l border-t border-hairline [&>:last-child:nth-child(odd)]:col-span-2">
                {project.metrics.map(metric => (
                  <div key={metric.label.en} className="flex min-w-0 flex-col border-b border-r border-hairline p-4">
                    <dt className="order-2 mt-1 text-meta leading-snug text-muted">{t(metric.label, locale)}</dt>
                    <dd className="break-words font-mono text-xl font-medium tabular-nums text-ink">{t(metric.value, locale)}</dd>
                  </div>
                ))}
              </dl>
            </motion.section>
          )}

          {project.highlights.length > 0 && (
            <motion.section variants={rise} className="mt-10">
              <h3 className="font-mono text-meta text-muted">
                {zh ? '工程亮点' : 'Engineering highlights'}
              </h3>
              <ol className="mt-4 divide-y divide-hairline border-y border-hairline">
                {project.highlights.map((highlight, index) => (
                  <li key={highlight.en} className="flex gap-4 py-4">
                    <span className="mt-0.5 font-mono text-xs tabular-nums text-accent-fg" aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="text-pretty text-[15px] leading-relaxed text-ink">{t(highlight, locale)}</span>
                  </li>
                ))}
              </ol>
            </motion.section>
          )}

          <motion.section variants={rise} className="mt-10">
            <h3 className="font-mono text-meta text-muted">
              {zh ? '技术栈' : 'Stack'}
            </h3>
            <ul role="list" className="mt-4 flex flex-wrap gap-2">
              {project.stack.map(skill => (
                <li key={t(skill, 'en')} className="rounded border border-hairline px-2.5 py-1 font-mono text-meta text-muted">
                  {t(skill, locale)}
                </li>
              ))}
            </ul>
          </motion.section>

          {project.links.length > 0 && (
            <motion.div variants={rise} className="mt-10 flex flex-wrap gap-3 pb-4">
              {project.links.map((link, index) => (
                <motion.a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  whileHover="hover"
                  whileTap={{ scale: 0.97 }}
                  transition={PRESS}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-md px-5 py-2 text-sm font-medium transition-colors duration-200 ${
                    index === 0
                      ? 'bg-ink text-paper hover:opacity-90'
                      : 'border border-hairline text-ink hover:border-ink/40'
                  }`}
                >
                  {t(link.label, locale)}
                  <motion.span variants={arrow} transition={SPRING} className="inline-flex" aria-hidden="true">
                    <ArrowUpRight size={15} strokeWidth={1.75} />
                  </motion.span>
                </motion.a>
              ))}
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  )
}
