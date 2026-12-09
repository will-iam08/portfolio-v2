import type { ComponentType, ReactNode } from 'react'
import { motion } from 'motion/react'
import { Activity, Award, Clapperboard, Code, Cpu, Database, Dumbbell, GraduationCap, MapPin, Mountain, Wrench } from 'lucide-react'
import { awards, hobbies, profile, t } from '@/data/portfolio'
import type { Locale } from '@/types/portfolio'

type AboutSectionProps = {
  locale: Locale
}

type IconType = ComponentType<{ size?: number; strokeWidth?: number }>

const EASE = [0.22, 1, 0.36, 1] as const
// Reveals shift position and scale only (never opacity), so content can't get stuck invisible.
const VIEWPORT = { once: true, amount: 0.15 } as const

// One icon per skill group and per hobby, matched by position / id.
const skillIcons: IconType[] = [Code, Wrench, Database, Cpu]
const hobbyIcons: Record<string, IconType> = { gym: Dumbbell, hiking: Mountain, tennis: Activity }

/** Keeps "Co-op" on one line: the hyphen is otherwise a legal break point ("Co-" / "op"). */
const noBreak = (text: string) =>
  text.split(/(co-op)/i).map((part, index) =>
    index % 2 ? <span key={index} className="whitespace-nowrap">{part}</span> : part,
  )

/** A bento cell: lit from above, deepens softly under the pointer, springs into place on scroll. */
function Cell({ className = '', delay = 0, glow = false, children }: {
  className?: string
  delay?: number
  glow?: boolean
  children: ReactNode
}) {
  return (
    <motion.div
      data-reveal
      initial={{ y: 30, scale: 0.98 }}
      whileInView={{ y: 0, scale: 1 }}
      viewport={VIEWPORT}
      transition={{ type: 'spring', stiffness: 170, damping: 26, mass: 0.9, delay }}
      className={`surface surface--lift relative min-w-0 overflow-hidden rounded-2xl p-6 sm:p-7 ${className}`}
    >
      {glow && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-accent/15 blur-3xl"
        />
      )}
      <div className="relative">{children}</div>
    </motion.div>
  )
}

function IconTile({ icon: Icon }: { icon: IconType }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent-fg shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_22%,transparent)]"
    >
      <Icon size={17} strokeWidth={1.75} />
    </span>
  )
}

export function AboutSection({ locale }: AboutSectionProps) {
  const zh = locale === 'zh'

  return (
    <section id="about" tabIndex={-1} aria-labelledby="about-title">
      <div className="mx-auto max-w-6xl px-5 pt-16 pb-20 sm:px-8 lg:pt-24 lg:pb-28">
        <motion.header
          data-reveal
          initial={{ y: 20 }}
          whileInView={{ y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.8, ease: EASE }}
          className="section-head"
        >
          <div>
            <h2 id="about-title" className="text-balance text-title font-semibold tracking-title text-ink">
              {zh ? '关于' : 'About'}
            </h2>
            <p className="mt-3 max-w-xl text-pretty text-lead font-medium text-muted">
              {zh ? '背景与技术栈' : 'Background & stack'}
            </p>
          </div>
        </motion.header>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <Cell glow className="lg:col-span-7">
            <div className="flex items-center gap-3">
              <IconTile icon={GraduationCap} />
              <h3 className="text-[13px] font-semibold text-muted">{zh ? '教育背景' : 'Education'}</h3>
            </div>
            <p className="mt-6 text-heading font-semibold tracking-title text-ink">{t(profile.school, locale)}</p>
            <p className="mt-3 max-w-xl text-pretty text-base leading-relaxed text-muted">
              {noBreak(t(profile.program, locale))}
            </p>
            <p className="mt-5 inline-flex items-center gap-1.5 text-meta text-muted">
              <MapPin size={13} strokeWidth={1.9} className="text-accent-fg" aria-hidden="true" />
              {t(profile.location, locale)}
            </p>
          </Cell>

          <Cell delay={0.08} className="lg:col-span-5">
            <div className="flex items-center gap-3">
              <IconTile icon={Award} />
              <h3 className="text-[13px] font-semibold text-muted">{zh ? '奖项与荣誉' : 'Awards & Distinctions'}</h3>
            </div>
            <ul role="list" className="mt-5 divide-y divide-hairline">
              {awards.map(award => (
                <li key={award.en} className="flex gap-3.5 py-3.5 first:pt-0 last:pb-0">
                  <span
                    aria-hidden="true"
                    className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-accent shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_20%,transparent)]"
                  />
                  <span className="text-pretty text-[15px] leading-snug text-ink">{t(award, locale)}</span>
                </li>
              ))}
            </ul>
          </Cell>

          <h3 className="mt-6 px-1 text-[13px] font-semibold text-muted lg:col-span-12">
            {zh ? '技术栈' : 'Technical Stack'}
          </h3>

          {profile.skills.map((group, index) => (
            <Cell
              key={group.label.en}
              delay={(index % 2) * 0.08}
              className={index % 2 === 0 ? 'lg:col-span-5' : 'lg:col-span-7'}
            >
              <div className="flex items-center gap-3">
                <IconTile icon={skillIcons[index % skillIcons.length]} />
                <h4 className="text-[15px] font-semibold text-ink">{t(group.label, locale)}</h4>
              </div>
              <ul role="list" className="mt-5 flex flex-wrap gap-2">
                {group.items.map(skill => (
                  <li key={t(skill, 'en')} className="chip chip--skill">
                    {t(skill, locale)}
                  </li>
                ))}
              </ul>
            </Cell>
          ))}

          <Cell className="mt-2 lg:col-span-8">
            <h3 className="text-[13px] font-semibold text-muted">{t(hobbies.label, locale)}</h3>
            <ul role="list" className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {hobbies.activities.map(activity => {
                const Icon = hobbyIcons[activity.id] ?? Activity
                return (
                  <li key={activity.id} className="surface-inset rounded-xl p-4">
                    <div className="flex items-center gap-2.5 text-ink">
                      <span aria-hidden="true" className="text-accent-fg">
                        <Icon size={16} strokeWidth={1.75} />
                      </span>
                      <p className="text-sm font-semibold">{t(activity.label, locale)}</p>
                    </div>
                    <p className="mt-2.5 text-pretty text-[13px] leading-relaxed text-muted">{t(activity.note, locale)}</p>
                  </li>
                )
              })}
            </ul>
          </Cell>

          <Cell delay={0.08} glow className="mt-2 lg:col-span-4">
            <div className="flex items-center gap-3">
              <IconTile icon={Clapperboard} />
              <h3 className="text-[13px] font-semibold text-muted">{zh ? '最近在看' : 'Recently watched'}</h3>
            </div>
            <p className="mt-6 text-xl text-ink">
              <span className="font-semibold italic">{hobbies.movie.title}</span>
              <span className="ml-2 font-mono text-xs tabular-nums text-muted">({hobbies.movie.year})</span>
            </p>
            <p className="mt-2.5 text-pretty text-sm leading-relaxed text-muted">
              {t(hobbies.movie.note, locale)}
            </p>
          </Cell>
        </div>
      </div>
    </section>
  )
}
