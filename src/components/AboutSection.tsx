import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { awards, hobbies, profile, t } from '@/data/portfolio'
import type { Locale } from '@/types/portfolio'

type AboutSectionProps = {
  locale: Locale
}

const EASE = [0.22, 1, 0.36, 1] as const

// Reveals shift position only (never opacity), so content can't get stuck invisible.
const reveal = {
  initial: { y: 14 },
  whileInView: { y: 0 },
  viewport: { once: true, amount: 0.12 },
  transition: { duration: 0.7, ease: EASE },
} as const

/** Keeps "Co-op" on one line: the hyphen is otherwise a legal break point ("Co-" / "op"). */
const noBreak = (text: string) =>
  text.split(/(co-op)/i).map((part, index) =>
    index % 2 ? <span key={index} className="whitespace-nowrap">{part}</span> : part,
  )

/** Hanging-label row: the label sits in its own column, content to its right. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <motion.div
      data-reveal
      {...reveal}
      className="grid grid-cols-1 gap-x-10 gap-y-4 border-t border-hairline py-8 lg:grid-cols-12 lg:py-10"
    >
      <h3 className="font-mono text-meta text-muted lg:col-span-3">{label}</h3>
      <div className="min-w-0 lg:col-span-9">{children}</div>
    </motion.div>
  )
}

export function AboutSection({ locale }: AboutSectionProps) {
  const zh = locale === 'zh'

  return (
    <section id="about" tabIndex={-1} aria-labelledby="about-title">
      <div className="mx-auto max-w-6xl px-5 pb-14 sm:px-8 lg:pb-20">
        <motion.header data-reveal {...reveal} className="folio">
          <div>
            <p className="kicker" data-index="03">
              {zh ? '背景与技术栈' : 'Background & stack'}
            </p>
            <h2 id="about-title" className="mt-3 text-balance text-title font-semibold tracking-title text-ink">
              {zh ? '关于' : 'About'}
            </h2>
          </div>
        </motion.header>

        <div>
          <Row label={zh ? '教育背景' : 'Education'}>
            <p className="text-heading font-semibold tracking-title text-ink">{t(profile.school, locale)}</p>
            <p className="mt-2 max-w-2xl text-pretty text-base leading-relaxed text-muted">
              {noBreak(t(profile.program, locale))}
            </p>
            <p className="mt-3 font-mono text-meta text-muted">{t(profile.location, locale)}</p>
          </Row>

          <Row label={zh ? '奖项与荣誉' : 'Awards & Distinctions'}>
            <ul role="list" className="space-y-4">
              {awards.map(award => (
                <li key={award.en} className="flex gap-4">
                  <span className="mt-[0.8em] h-px w-4 shrink-0 bg-accent/60" aria-hidden="true" />
                  <span className="text-pretty text-base leading-snug text-ink">{t(award, locale)}</span>
                </li>
              ))}
            </ul>
          </Row>

          <Row label={zh ? '技术栈' : 'Technical Stack'}>
            <div className="grid grid-cols-1 border-l border-t border-hairline sm:grid-cols-2">
              {profile.skills.map((group, gi) => (
                <div
                  key={group.label.en}
                  className="flex min-w-0 flex-col border-b border-r border-hairline bg-elevated/50 p-5"
                >
                  <p className="flex items-baseline justify-between font-mono text-meta text-muted">
                    <span className="text-ink">{t(group.label, locale)}</span>
                    <span className="tabular-nums" aria-hidden="true">{String(gi + 1).padStart(2, '0')}</span>
                  </p>
                  <ul role="list" className="mt-4 flex flex-wrap gap-1.5">
                    {group.items.map(item => (
                      <li
                        key={t(item, 'en')}
                        className="rounded border border-hairline bg-paper px-2 py-0.5 font-mono text-meta text-ink"
                      >
                        {t(item, locale)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Row>

          <Row label={t(hobbies.label, locale)}>
            <ul role="list" className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-3">
              {hobbies.activities.map(activity => (
                <li key={activity.id}>
                  <p className="text-sm font-medium text-ink">{t(activity.label, locale)}</p>
                  <p className="mt-1.5 text-pretty text-sm leading-relaxed text-muted">{t(activity.note, locale)}</p>
                </li>
              ))}
            </ul>
            <div className="mt-8 border-t border-hairline pt-5">
              <p className="font-mono text-meta text-muted">{zh ? '最近在看' : 'Recently watched'}</p>
              <p className="mt-1.5 text-base text-ink">
                <span className="font-medium italic">{hobbies.movie.title}</span>
                <span className="ml-2 font-mono text-xs tabular-nums text-muted">({hobbies.movie.year})</span>
              </p>
              <p className="mt-1 max-w-xl text-pretty text-sm leading-relaxed text-muted">
                {t(hobbies.movie.note, locale)}
              </p>
            </div>
          </Row>
        </div>
      </div>
    </section>
  )
}
