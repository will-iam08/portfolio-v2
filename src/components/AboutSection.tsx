import { motion } from 'motion/react'
import { awards, hobbies, profile, t } from '@/data/portfolio'
import type { Locale } from '@/types/portfolio'

type AboutSectionProps = {
  locale: Locale
}

const EASE = [0.22, 1, 0.36, 1] as const

const reveal = {
  initial: { y: 12 },
  whileInView: { y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.55, ease: EASE },
} as const

function Label({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted">{children}</h3>
  )
}

export function AboutSection({ locale }: AboutSectionProps) {
  const zh = locale === 'zh'

  return (
    <section id="about" tabIndex={-1} aria-labelledby="about-title" className="border-t border-hairline">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-24">
        <motion.header {...reveal} className="mb-10 lg:mb-14">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-accent-fg">
            03 // {zh ? '背景与技术栈' : 'BACKGROUND & STACK'}
          </p>
          <h2 id="about-title" className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {zh ? '关于' : 'About'}
          </h2>
        </motion.header>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left: education, awards, off the clock */}
          <div className="space-y-12 lg:col-span-5">
            <motion.div {...reveal}>
              <Label>{zh ? '教育背景' : 'Education'}</Label>
              <div className="mt-4 border-t border-ink pt-5">
                <p className="text-xl font-semibold tracking-tight text-ink">{t(profile.school, locale)}</p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{t(profile.program, locale)}</p>
                <p className="mt-3 font-mono text-xs text-muted">{t(profile.location, locale)}</p>
              </div>
            </motion.div>

            <motion.div {...reveal}>
              <Label>{zh ? '奖项与荣誉' : 'Awards & Distinctions'}</Label>
              <ul role="list" className="mt-4 divide-y divide-hairline border-y border-hairline">
                {awards.map((award, i) => (
                  <li key={award.en} className="flex gap-4 py-3.5">
                    <span className="mt-0.5 font-mono text-xs tabular-nums text-accent-fg" aria-hidden="true">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[15px] leading-snug text-ink">{t(award, locale)}</span>
                  </li>
                ))}
              </ul>
            </motion.div>

            <motion.div {...reveal}>
              <Label>{t(hobbies.label, locale)}</Label>
              <div className="mt-4 border border-hairline bg-elevated p-5">
                <ul role="list" className="space-y-3">
                  {hobbies.activities.map((a) => (
                    <li key={a.id} className="flex items-baseline justify-between gap-4">
                      <span className="shrink-0 text-sm font-medium text-ink">{t(a.label, locale)}</span>
                      <span className="text-right text-xs text-muted">{t(a.note, locale)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-5 border-t border-hairline pt-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    {zh ? '最近在看' : 'Recently watched'}
                  </p>
                  <p className="mt-1.5 text-sm text-ink">
                    <span className="font-medium italic">{hobbies.movie.title}</span>
                    <span className="ml-2 font-mono text-xs tabular-nums text-muted">
                      ({hobbies.movie.year})
                    </span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{t(hobbies.movie.note, locale)}</p>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Right: technical stack matrix */}
          <motion.div {...reveal} className="lg:col-span-7">
            <Label>{zh ? '技术栈' : 'Technical Stack'}</Label>
            <div className="mt-4 grid grid-cols-1 border-l border-t border-hairline sm:grid-cols-2">
              {profile.skills.map((group, gi) => (
                <div
                  key={group.label.en}
                  className="flex flex-col border-b border-r border-hairline bg-elevated/50 p-5"
                >
                  <p className="flex items-baseline justify-between font-mono text-[11px] uppercase tracking-wider text-muted">
                    <span className="text-ink">{t(group.label, locale)}</span>
                    <span className="tabular-nums" aria-hidden="true">{String(gi + 1).padStart(2, '0')}</span>
                  </p>
                  <ul role="list" className="mt-4 flex flex-wrap gap-1.5">
                    {group.items.map((item) => (
                      <li
                        key={t(item, 'en')}
                        className="rounded border border-hairline bg-paper px-2 py-0.5 font-mono text-xs text-ink"
                      >
                        {t(item, locale)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
