import { motion, type Variants } from 'motion/react'
import { ArrowUpRight, X } from 'lucide-react'
import { t } from '@/data/portfolio'
import { ProjectVideoPreview } from '@/components/ProjectVideoPreview'
import type { Locale, Project } from '@/types/portfolio'

const EASE = [0.22, 1, 0.36, 1] as const
const SPRING = { type: 'spring', stiffness: 520, damping: 40 } as const
const PRESS = { type: 'spring', stiffness: 640, damping: 32 } as const

// The sheet slides in (CSS); its content settles a beat behind it. Transform only.
const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.12 } },
}
const rise: Variants = {
  hidden: { y: 18 },
  show: { y: 0, transition: { duration: 0.7, ease: EASE } },
}
const arrow: Variants = {
  hover: { x: 2, y: -2 },
}

const groupLabel = 'text-[13px] font-semibold text-muted'

export function ProjectDrawer({ project, locale, closing = false, onClose }: {
  project: Project
  locale: Locale
  closing?: boolean
  onClose: () => void
}) {
  const zh = locale === 'zh'
  const title = t(project.shortTitle, locale) || t(project.title, locale)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-hairline px-5 py-3.5 sm:px-7">
        <p className="kicker kicker--quiet" data-index={project.index}>
          {t(project.category, locale)}
        </p>
        <motion.button
          data-initial-focus
          type="button"
          onClick={() => { if (!closing) onClose() }}
          whileTap={{ scale: 0.94 }}
          transition={PRESS}
          aria-label={zh ? '关闭项目详情' : 'Close case study'}
          aria-keyshortcuts="Escape"
          className="nav-btn shrink-0 gap-2 px-3 font-mono"
        >
          {zh ? '关闭' : 'Close'}
          <X size={15} strokeWidth={1.75} aria-hidden="true" />
        </motion.button>
      </div>

      <div
        key={project.id}
        role="region"
        aria-label={zh ? '项目详情内容' : 'Case study content'}
        tabIndex={0}
        data-lenis-prevent
        className="scrollbar-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-8 focus-visible:outline-offset-[-3px] sm:px-7 sm:pt-6 sm:pb-10"
      >
        <motion.div variants={stagger} initial="hidden" animate="show">
          {project.media && (
            <motion.div variants={rise}>
              <ProjectVideoPreview
                media={project.media}
                locale={locale}
                variant="theater"
                paused={closing}
                label={zh ? `${title}演示视频` : `${title} showcase video`}
              />
            </motion.div>
          )}

          <motion.div variants={rise} className="mt-9">
            <h2
              id="project-drawer-title"
              className="text-balance text-[clamp(1.875rem,1.5rem+1.4vw,2.375rem)] leading-[1.12] font-semibold tracking-title text-ink"
            >
              {t(project.title, locale)}
            </h2>
            <p className="mt-4 text-pretty text-base text-muted">{t(project.tagline, locale)}</p>
          </motion.div>

          <motion.dl variants={rise} className="mt-7 grid grid-cols-2 gap-2.5">
            <div className="surface-inset rounded-xl px-4 py-3.5">
              <dt className="text-meta font-medium text-muted">{zh ? '角色' : 'Role'}</dt>
              <dd className="mt-1 text-pretty text-sm font-medium text-ink">{t(project.role, locale)}</dd>
            </div>
            <div className="surface-inset rounded-xl px-4 py-3.5">
              <dt className="text-meta font-medium text-muted">{zh ? '时间' : 'Period'}</dt>
              <dd className="mt-1 text-sm font-medium tabular-nums text-ink">{t(project.period, locale)}</dd>
            </div>
          </motion.dl>

          <motion.p variants={rise} className="mt-8 text-pretty text-base leading-relaxed text-ink">
            {t(project.summary, locale)}
          </motion.p>

          {project.metrics.length > 0 && (
            <motion.section variants={rise} className="mt-10" aria-labelledby="project-metrics-title">
              <h3 id="project-metrics-title" className={groupLabel}>
                {zh ? '关键指标' : 'Metrics'}
              </h3>
              <dl className="mt-4 grid grid-cols-2 gap-3 [&>:last-child:nth-child(odd)]:col-span-2">
                {project.metrics.map(metric => (
                  <div key={metric.label.en} className="surface surface--flat flex min-w-0 flex-col rounded-2xl p-4">
                    <dt className="order-2 mt-1.5 text-meta leading-snug text-muted">{t(metric.label, locale)}</dt>
                    <dd className="break-words font-mono text-xl font-medium tabular-nums tracking-tight text-ink sm:text-2xl">
                      {t(metric.value, locale)}
                    </dd>
                  </div>
                ))}
              </dl>
            </motion.section>
          )}

          {project.highlights.length > 0 && (
            <motion.section variants={rise} className="mt-10">
              <h3 className={groupLabel}>
                {zh ? '工程亮点' : 'Engineering highlights'}
              </h3>
              <ul role="list" className="surface-inset mt-4 divide-y divide-hairline rounded-2xl">
                {project.highlights.map(highlight => (
                  <li key={highlight.en} className="flex gap-3.5 px-4 py-4">
                    {/* Accent marker: these are findings, not steps, so no numbering */}
                    <span
                      aria-hidden="true"
                      className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-accent shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_20%,transparent)]"
                    />
                    <span className="text-pretty text-[15px] leading-relaxed text-ink">{t(highlight, locale)}</span>
                  </li>
                ))}
              </ul>
            </motion.section>
          )}

          <motion.section variants={rise} className="mt-10">
            <h3 className={groupLabel}>
              {zh ? '技术栈' : 'Stack'}
            </h3>
            <ul role="list" className="mt-4 flex flex-wrap gap-2">
              {project.stack.map(skill => (
                <li key={t(skill, 'en')} className="chip chip--skill">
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
                  className={`btn ${index === 0 ? 'btn-primary' : 'btn-glass'}`}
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
