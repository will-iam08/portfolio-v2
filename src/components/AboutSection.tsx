import type { ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { awards, experience, hobbies, profile } from '@/data/portfolio'

/** The order the strip is meant to read in, whatever order the data lists them. */
const HOBBY_ORDER = ['tennis', 'gym', 'hiking']

/**
 * "Electrium Mobility — Stealth Bike" is an organisation and the thing built there. Set as one line
 * the dash can end up stranded at the start of a wrapped line, so the two parts get their own voices.
 */
function OrganizationTitle({ id, value }: { id: string; value: string }) {
  const [name, ...rest] = value.split(/\s+[—–]\s+/)
  const descriptor = rest.join(', ')
  return (
    <h4
      id={id}
      className="text-balance font-serif text-[clamp(2.25rem,1.6rem+2.6vw,3.75rem)] leading-none tracking-[-0.025em] text-ink"
    >
      {name}
      {descriptor && (
        <span className="mt-2.5 block font-serif text-[clamp(1.25rem,1.05rem+0.8vw,1.625rem)] leading-tight tracking-[-0.01em] text-muted italic">
          <span className="sr-only">, </span>
          {descriptor}
        </span>
      )}
    </h4>
  )
}

/**
 * One group of the page, set like a catalogue entry: a heavy rule, a marginal label in the left
 * column (it stays put while a long entry scrolls past), and the content on the right.
 */
function Group({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-12 gap-y-6 border-t border-ink pt-5 lg:grid-cols-12">
      <h3
        id={id}
        className="font-serif text-[1.5rem] leading-none tracking-[-0.01em] text-ink italic lg:sticky lg:top-[calc(var(--nav-height)+1.5rem)] lg:col-span-3 lg:self-start"
      >
        {label}
      </h3>
      <div className="min-w-0 lg:col-span-9">{children}</div>
    </section>
  )
}

export function AboutSection() {
  const hobbyList = [...hobbies].sort((a, b) => {
    const rank = (id: string) => (HOBBY_ORDER.includes(id) ? HOBBY_ORDER.indexOf(id) : HOBBY_ORDER.length)
    return rank(a.id) - rank(b.id)
  })
  const programHasYears = /20\d\d/.test(profile.program)

  return (
    <section id="about" tabIndex={-1} aria-labelledby="about-title">
      <div className="mx-auto max-w-[84rem] px-5 pt-24 pb-24 sm:px-8 lg:px-12 lg:pt-36 lg:pb-36">
        <h2 id="about-title" className="font-serif text-display tracking-[-0.03em] text-ink">
          About
        </h2>

        <div className="mt-14 space-y-16 lg:mt-20 lg:space-y-24">
          <Group id="about-experience" label="Experience & leadership">
            <div className="space-y-16">
              {experience.map(item => (
                <article key={item.id} aria-labelledby={`${item.id}-title`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                    <OrganizationTitle id={`${item.id}-title`} value={item.organization} />
                    <p className="font-mono text-[12px] tabular-nums text-muted">{item.period}</p>
                  </div>
                  <p className="mt-4 text-[15px] font-medium text-ink">{item.role}</p>
                  {item.location && <p className="mt-0.5 text-[13px] text-muted">{item.location}</p>}

                  <p className="mt-7 max-w-[62ch] text-pretty text-base leading-[1.75] text-ink/90">{item.summary}</p>

                  {item.highlights.length > 0 && (
                    <ul role="list" className="mt-8 divide-y divide-hairline border-y border-hairline">
                      {item.highlights.map(highlight => (
                        <li key={highlight} className="flex gap-4 py-4">
                          {/* A short printed dash: findings, not steps, so nothing is numbered */}
                          <span aria-hidden="true" className="mt-[0.82em] h-px w-3.5 shrink-0 bg-accent" />
                          <span className="max-w-[64ch] text-pretty text-[15px] leading-[1.7] text-ink">{highlight}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <p className="mt-6 max-w-[60ch] font-mono text-[12.5px] leading-[1.9] text-muted">
                    <span className="sr-only">Stack: </span>
                    {item.stack.join(', ')}
                  </p>

                  {item.links && item.links.length > 0 && (
                    <ul role="list" className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-[15px] font-medium text-ink">
                      {item.links.map(link => (
                        <li key={link.href}>
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-cursor="OPEN"
                            className="link-rule inline-flex items-center gap-1.5"
                          >
                            {link.label}
                            <span className="sr-only"> (opens in a new tab)</span>
                            <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" className="text-muted" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </Group>

          <Group id="about-education" label="Education & honors">
            <div className="grid gap-10 md:grid-cols-2 md:gap-12">
              <div>
                <p className="text-balance font-serif text-[clamp(1.875rem,1.4rem+1.6vw,2.75rem)] leading-[1.04] tracking-[-0.02em] text-ink">
                  {profile.school}
                </p>
                <p className="mt-4 max-w-[34ch] text-pretty text-[15px] leading-relaxed text-muted">{profile.program}</p>
                {!programHasYears && <p className="mt-1 font-mono text-[12px] tabular-nums text-muted">2026–2031</p>}
              </div>
              <ul role="list" aria-label="Awards" className="divide-y divide-hairline border-b border-hairline">
                {awards.map(award => (
                  <li key={award} className="py-4 text-pretty text-[15px] leading-snug text-ink">
                    {award}
                  </li>
                ))}
              </ul>
            </div>
          </Group>

          <Group id="about-stack" label="Technical stack">
            <dl>
              {profile.skills.map(group => (
                <div
                  key={group.label}
                  className="grid gap-x-8 gap-y-2 border-b border-hairline py-4 sm:grid-cols-[11.5rem_minmax(0,1fr)]"
                >
                  <dt className="text-[13px] font-medium text-muted">{group.label}</dt>
                  <dd>
                    <ul role="list" className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[13.5px] leading-[1.9] text-ink">
                      {group.items.map(skill => (
                        <li key={skill}>{skill}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          </Group>

          <Group id="about-off-the-clock" label="Off the clock">
            <ul role="list" className="grid gap-x-8 gap-y-9 sm:grid-cols-3">
              {hobbyList.map(activity => (
                <li key={activity.id} className="border-t border-hairline pt-4">
                  <p className="font-serif text-[2rem] leading-none tracking-[-0.015em] text-ink">{activity.label}</p>
                  <p className="mt-3 text-pretty text-[14px] leading-relaxed text-muted">{activity.note}</p>
                </li>
              ))}
            </ul>
          </Group>
        </div>
      </div>
    </section>
  )
}
