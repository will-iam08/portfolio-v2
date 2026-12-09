import { ArrowUpRight, X } from 'lucide-react'
import { t } from '@/data/portfolio'
import type { Locale, Project } from '@/types/portfolio'

export function ProjectDrawer({ project, locale, onClose }: {
  project: Project
  locale: Locale
  onClose: () => void
}) {
  const zh = locale === 'zh'

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-hairline px-6 py-4 sm:px-8">
        <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
          <span className="text-accent-fg">{project.index}</span>
          <span className="mx-2" aria-hidden="true">/</span>
          {t(project.category, locale)}
        </p>
        <button
          data-initial-focus
          type="button"
          onClick={onClose}
          aria-label={zh ? '关闭项目详情' : 'Close case study'}
          aria-keyshortcuts="Escape"
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border border-hairline px-2.5 font-mono text-[11px] text-muted hover:border-ink/30 hover:text-ink"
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
        <h2 id="project-drawer-title" className="text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
          {t(project.title, locale)}
        </h2>
        <p className="mt-3 text-base text-muted">{t(project.tagline, locale)}</p>

        <dl className="mt-8 grid grid-cols-2 border-y border-hairline">
          <div className="border-r border-hairline py-4 pr-4">
            <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
              {zh ? '角色' : 'Role'}
            </dt>
            <dd className="mt-1 text-sm text-ink">{t(project.role, locale)}</dd>
          </div>
          <div className="py-4 pl-5">
            <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">
              {zh ? '时间' : 'Period'}
            </dt>
            <dd className="mt-1 text-sm text-ink">{t(project.period, locale)}</dd>
          </div>
        </dl>

        <p className="mt-8 text-[15px] leading-relaxed text-ink">{t(project.summary, locale)}</p>

        {project.metrics.length > 0 && (
          <section className="mt-10" aria-labelledby="project-metrics-title">
            <h3 id="project-metrics-title" className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              {zh ? '关键指标' : 'Metrics'}
            </h3>
            <dl className="mt-4 grid grid-cols-2 border-l border-t border-hairline sm:grid-cols-3">
              {project.metrics.map(metric => (
                <div key={metric.label.en} className="flex flex-col border-b border-r border-hairline p-4">
                  <dt className="order-2 mt-1 text-xs leading-snug text-muted">{t(metric.label, locale)}</dt>
                  <dd className="font-mono text-xl font-medium tabular-nums text-ink">{t(metric.value, locale)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {project.highlights.length > 0 && (
          <section className="mt-10">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
              {zh ? '工程亮点' : 'Engineering highlights'}
            </h3>
            <ol className="mt-4 divide-y divide-hairline border-y border-hairline">
              {project.highlights.map((highlight, index) => (
                <li key={highlight.en} className="flex gap-4 py-4">
                  <span className="mt-0.5 font-mono text-xs tabular-nums text-accent-fg" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-[15px] leading-relaxed text-ink">{t(highlight, locale)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="mt-10">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            {zh ? '技术栈' : 'Stack'}
          </h3>
          <ul role="list" className="mt-4 flex flex-wrap gap-2">
            {project.stack.map(skill => (
              <li key={t(skill, 'en')} className="rounded border border-hairline px-2.5 py-1 font-mono text-xs text-muted">
                {t(skill, locale)}
              </li>
            ))}
          </ul>
        </section>

        {project.links.length > 0 && (
          <div className="mt-10 flex flex-wrap gap-3 pb-4">
            {project.links.map((link, index) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex min-h-11 items-center gap-2 rounded-md px-5 py-2 text-sm font-medium ${
                  index === 0
                    ? 'bg-ink text-paper hover:opacity-90'
                    : 'border border-hairline text-ink hover:border-ink/40'
                }`}
              >
                {t(link.label, locale)}
                <ArrowUpRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
