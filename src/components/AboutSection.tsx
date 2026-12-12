import { useCallback, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, ArrowUp, ArrowUpRight, X } from 'lucide-react'
import { OwnershipNote } from '@/components/OwnershipNote'
import { awards, experience, hobbies, journeyChapters, profile } from '@/data/portfolio'
import type { HobbyActivity, Project, SoundCue } from '@/types/portfolio'

type AboutSectionProps = {
  /** The projects the stack is cross-referenced against. */
  projects: Project[]
  onSelectProject: (project: Project) => void
  /** Tactile cues; the page decides whether anything is audible. */
  onSound?: (cue: SoundCue) => void
  /** Scrolls to an element by id (the page owns the smooth scroller). */
  onNavigate?: (id: string) => void
}

const EASE = [0.22, 1, 0.36, 1] as const
const INDICATOR = { type: 'spring', stiffness: 520, damping: 44, mass: 0.8 } as const

/** The order the strip is meant to read in, whatever order the data lists them. */
const HOBBY_ORDER = ['snowboarding', 'tennis', 'gym', 'hiking']
const hobbyList = [...hobbies].sort((a, b) => {
  const rank = (id: string) => (HOBBY_ORDER.includes(id) ? HOBBY_ORDER.indexOf(id) : HOBBY_ORDER.length)
  return rank(a.id) - rank(b.id)
})

/* ---------------------------------------------------------------------------
   The proof behind each skill
   Every skill in the stack is matched, as a whole word, against everything the portfolio says
   about each project and role: the stack lists, the highlights, the summary. "Java" never matches
   "JavaScript"; "PWAs" matches "PWA"; "I²C" matches "Software I²C"; "ESP32" matches "ESP32-S".
   --------------------------------------------------------------------------- */

type Source = {
  kind: 'project' | 'experience'
  id: string
  title: string
  role: string
  period: string
  /** Everything it says about itself, most specific first: highlights, then summary and tagline. */
  sentences: string[]
  stack: string[]
  github: boolean
  project?: Project
}

type Proof = {
  source: Source
  /** The sentence that says it best, or null when the skill is only listed in the stack. */
  sentence: string | null
  /** The stack entry that matched ("ESP32-S" for "ESP32"), if any. */
  listed: string | null
  viaGitHub: boolean
}

type Rule = { patterns?: string[]; viaGitHub?: boolean }

/** Skills whose name is not how the work describes them. Every other skill matches its own name. */
const RULES: Record<string, Rule> = {
  PWAs: { patterns: ['pwas?', 'progressive web apps?'] },
  'REST APIs': { patterns: ['rest(?:ful)?\\s+apis?'] },
  'Node.js': { patterns: ['node\\.?js'] },
  PostgreSQL: { patterns: ['postgres(?:ql)?'] },
  // Git is what GitHub is built on: the work that lives in a GitHub repository was done in Git.
  Git: { patterns: ['git(?:hub)?'], viaGitHub: true },
  Soldering: { patterns: ['solder\\w*'] },
}

/** "I²C" and "I2C" are the same bus: compare them as one. The replacement keeps every index. */
const normalise = (value: string) => value.replace(/²/g, '2')
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function patternFor(skill: string) {
  const alternatives = RULES[skill]?.patterns ?? [escapeRegExp(normalise(skill))]
  // A skill is a whole token, not a fragment: "Java" is not "JavaScript", "C++" is not "C".
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives.join('|')})(?![\\p{L}\\p{N}])`, 'iu')
}

const firstClause = (value: string) => value.split(/\s+[—–-]\s+/)[0]

function buildSources(projects: Project[]): Source[] {
  return [
    ...projects.map<Source>(project => ({
      kind: 'project',
      id: project.id,
      title: firstClause(project.title),
      role: project.role,
      period: project.period,
      sentences: [...project.highlights, project.summary, project.tagline],
      stack: project.stack,
      github: project.links.some(link => link.kind === 'github'),
      project,
    })),
    ...experience.map<Source>(item => ({
      kind: 'experience',
      id: item.id,
      title: firstClause(item.organization),
      role: item.role,
      period: item.period,
      sentences: [...item.highlights, item.summary],
      stack: item.stack,
      github: item.links?.some(link => link.kind === 'github') ?? false,
    })),
  ]
}

function proofFor(skill: string, sources: Source[]): Proof[] {
  const pattern = patternFor(skill)
  const viaGitHubRule = RULES[skill]?.viaGitHub === true
  return sources.flatMap(source => {
    const sentence = source.sentences.find(text => pattern.test(normalise(text))) ?? null
    const listed = source.stack.find(entry => pattern.test(normalise(entry))) ?? null
    const viaGitHub = viaGitHubRule && source.github
    return sentence || listed || viaGitHub ? [{ source, sentence, listed, viaGitHub }] : []
  })
}

/** The sentence with the skill itself picked out in vermilion ink. */
function Marked({ text, pattern }: { text: string; pattern: RegExp }) {
  const nodes: ReactNode[] = []
  let cursor = 0
  for (const match of normalise(text).matchAll(new RegExp(pattern.source, 'giu'))) {
    const start = match.index ?? 0
    nodes.push(text.slice(cursor, start))
    nodes.push(
      <mark
        key={start}
        className="bg-transparent text-accent-fg underline decoration-accent/45 underline-offset-[5px]"
      >
        {text.slice(start, start + match[0].length)}
      </mark>,
    )
    cursor = start + match[0].length
  }
  nodes.push(text.slice(cursor))
  return <>{nodes}</>
}

/** The fixed nav's height in pixels, read from the same token the stylesheet uses. */
function navHeight() {
  const root = document.documentElement
  const raw = getComputedStyle(root).getPropertyValue('--nav-height').trim()
  const value = Number.parseFloat(raw)
  if (Number.isNaN(value)) return 60
  return raw.endsWith('rem') ? value * Number.parseFloat(getComputedStyle(root).fontSize) : value
}

/** Tracks a node's height as it changes, so a region can animate to exactly its content. */
function useMeasuredHeight() {
  const [height, setHeight] = useState(0)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((node: HTMLElement | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!node) return
    // A node that is leaving reports nothing useful: keep the last real height until the next one.
    const read = () => {
      const next = node.offsetHeight
      if (next > 0) setHeight(next)
    }
    read()
    observer.current = new ResizeObserver(read)
    observer.current.observe(node)
  }, [])
  return { ref, height }
}

function ProofCard({ proof, pattern, onOpenProject, onViewExperience }: {
  proof: Proof
  pattern: RegExp
  onOpenProject: (project: Project) => void
  onViewExperience: (id: string) => void
}) {
  const { source } = proof
  const { project } = source
  return (
    <li className="min-w-0 border-t border-hairline pt-4">
      <div className="flex items-baseline justify-between gap-4 font-mono text-[11.5px] text-muted">
        <span>{source.kind === 'project' ? 'Project' : 'Experience'}</span>
        <span className="tabular-nums">{source.period}</span>
      </div>
      <h5 className="mt-3 text-balance font-serif text-[1.75rem] leading-[1.02] tracking-[-0.015em] text-ink">
        {source.title}
      </h5>
      <p className="mt-1.5 text-[13px] leading-snug text-muted">{source.role}</p>
      <p className="mt-4 max-w-[48ch] text-pretty text-[14.5px] leading-[1.65] text-ink/90">
        {proof.sentence ? (
          <Marked text={proof.sentence} pattern={pattern} />
        ) : proof.listed ? (
          <>Listed in the stack as <mark className="bg-transparent text-accent-fg underline decoration-accent/45 underline-offset-[5px]">{proof.listed}</mark>.</>
        ) : (
          'The code lives in a GitHub repository.'
        )}
      </p>

      {project ? (
        <button
          type="button"
          aria-haspopup="dialog"
          data-cursor="OPEN"
          onClick={event => {
            // Focus the button first, so closing the drawer hands focus back to a real control.
            event.currentTarget.focus({ preventScroll: true })
            onOpenProject(project)
          }}
          className="link-rule group/open mt-5 inline-flex items-center gap-1.5 text-[14.5px] font-medium text-ink"
        >
          Check out this project
          <span className="sr-only"> — {source.title}</span>
          <ArrowRight
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
            className="text-muted transition-transform duration-300 ease-out group-hover/open:translate-x-0.5"
          />
        </button>
      ) : (
        <button
          type="button"
          data-cursor="VIEW"
          onClick={() => onViewExperience(source.id)}
          className="link-rule group/view mt-5 inline-flex items-center gap-1.5 text-[14.5px] font-medium text-ink"
        >
          View experience
          <span className="sr-only"> at {source.title}</span>
          <ArrowUp
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
            className="text-muted transition-transform duration-300 ease-out group-hover/view:-translate-y-0.5"
          />
        </button>
      )}
    </li>
  )
}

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

function Journey({ onSound }: Pick<AboutSectionProps, 'onSound'>) {
  const [current, setCurrent] = useState(0)
  const measure = useMeasuredHeight()
  const reduced = useReducedMotion()
  const chapter = journeyChapters[current]
  const count = journeyChapters.length

  function choose(next: number) {
    if (next === current) return
    onSound?.('tick')
    setCurrent(next)
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    let next: number
    switch (event.key) {
      case 'ArrowLeft': next = (current + count - 1) % count; break
      case 'ArrowRight': next = (current + 1) % count; break
      case 'Home': next = 0; break
      case 'End': next = count - 1; break
      default: return
    }
    event.preventDefault()
    choose(next)
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <div className="border border-hairline">
      <div
        role="tablist"
        aria-labelledby="about-journey"
        onKeyDown={handleKeys}
        className="grid grid-cols-[0.8fr_1.1fr_1.1fr] border-b border-hairline sm:grid-cols-3"
      >
        {journeyChapters.map((item, index) => (
          <button
            key={item.id}
            id={`journey-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={index === current}
            aria-controls="journey-panel"
            tabIndex={index === current ? 0 : -1}
            data-cursor="VIEW"
            onClick={() => choose(index)}
            className="group relative flex min-w-0 flex-col items-center gap-x-2 gap-y-1 px-1.5 py-3 text-[12px] leading-snug font-medium text-muted transition-colors hover:text-ink focus-visible:z-10 aria-selected:text-ink sm:flex-row sm:justify-center sm:px-3 sm:py-4 sm:text-[13.5px]"
          >
            <span className="font-mono text-[11px] tabular-nums group-aria-selected:text-accent-fg">
              {item.index}<span className="hidden sm:inline"> ·</span>
            </span>
            <span className="text-balance">{item.place}</span>
            {index === current && (
              <motion.span
                layoutId="journey-tab"
                transition={INDICATOR}
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-px h-[2px] bg-accent"
              />
            )}
          </button>
        ))}
      </div>

      <div
        id="journey-panel"
        role="tabpanel"
        aria-labelledby={`journey-tab-${chapter.id}`}
        tabIndex={0}
        className="px-4 pt-4 focus-visible:outline-offset-[-3px] sm:px-8 sm:pt-5"
      >
        <div className="flex items-center justify-between gap-4">
          <p aria-live="polite" aria-atomic="true" className="text-pretty font-mono text-[11.5px] tabular-nums text-muted">
            <span className="sr-only">{chapter.place}, </span>{chapter.period}
          </p>
          <button
            type="button"
            data-cursor="VIEW"
            onClick={() => choose((current + 1) % count)}
            className="group inline-flex min-h-11 shrink-0 items-center gap-2 text-[13px] font-medium text-ink transition-colors hover:text-accent-fg"
          >
            Next chapter
            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </div>
        <motion.div
          initial={false}
          animate={{ height: measure.height || 'auto' }}
          transition={{ duration: reduced ? 0 : 0.38, ease: EASE }}
          className="overflow-hidden"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={chapter.id}
              ref={measure.ref}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { duration: reduced ? 0 : 0.28, ease: EASE } }}
              exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.12 } }}
              className="relative pt-3 pb-6 sm:pt-4 sm:pb-8"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 right-0 font-serif text-[clamp(5rem,10vw,8rem)] leading-[0.85] tracking-[-0.05em] text-ink/[0.065] select-none"
              >
                {chapter.index}
              </span>
              <h4 className="max-w-[27ch] pr-12 text-balance font-serif text-[clamp(1.9rem,1.3rem+2vw,3rem)] leading-[1.06] tracking-[-0.02em] text-ink sm:pr-24">
                {chapter.headline}
              </h4>
              <div className="mt-6 grid items-start gap-6 md:grid-cols-[1.8fr_1fr] md:gap-9">
                <p className="max-w-[65ch] text-pretty text-[15px] leading-[1.75] text-ink/90">{chapter.story}</p>
                <blockquote className="border-l border-hairline pl-5 text-pretty font-serif text-[clamp(1.375rem,1rem+0.8vw,1.75rem)] leading-[1.25] tracking-[-0.01em] text-sage italic">
                  “{chapter.takeaway}”
                </blockquote>
              </div>
              <ul
                role="list"
                aria-label={`${chapter.institution} milestones`}
                className="mt-7 grid gap-y-2 border-t border-hairline pt-5 font-mono text-[11.5px] leading-relaxed text-muted sm:grid-cols-3 sm:divide-x sm:divide-hairline"
              >
                {chapter.highlights.map(milestone => (
                  <li key={milestone} className="text-balance sm:px-4 sm:first:pl-0 sm:last:pr-0">{milestone}</li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  )
}

function HobbyCard({ activity, expanded, onToggle }: {
  activity: HobbyActivity
  expanded: boolean
  onToggle: () => void
}) {
  const measure = useMeasuredHeight()
  const reduced = useReducedMotion()
  const id = `hobby-${activity.id}`

  return (
    <li className="min-w-0 sm:contents">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={`${id}-story`}
        aria-labelledby={`${id}-title ${id}-toggle`}
        aria-describedby={`${id}-teaser`}
        data-cursor={expanded ? 'CLOSE' : 'OPEN'}
        onClick={onToggle}
        className="group flex w-full min-w-0 flex-col gap-3 border-t border-hairline pt-5 pb-6 text-left transition-colors hover:border-ink aria-expanded:border-accent"
      >
        <span className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <span id={`${id}-title`} className="font-serif text-[2rem] leading-none tracking-[-0.015em] text-ink">
            {activity.label}
          </span>
          <span className="inline-flex items-center gap-2 font-mono text-[11px] text-muted transition-colors group-hover:text-accent-fg group-aria-expanded:text-accent-fg">
            <span id={`${id}-toggle`}>{expanded ? 'Close' : 'Read story'}</span>
            <span aria-hidden="true" className="relative grid size-3 place-items-center">
              <span className="absolute h-px w-3 bg-current" />
              <span className="absolute h-3 w-px bg-current transition-transform duration-300 ease-out-expo group-aria-expanded:scale-y-0" />
            </span>
          </span>
        </span>
        <span id={`${id}-teaser`} className="max-w-[42ch] text-pretty text-[14px] leading-relaxed text-muted">
          {activity.teaser}
        </span>
      </button>
      <motion.div
        id={`${id}-story`}
        role="region"
        aria-labelledby={`${id}-title`}
        aria-hidden={!expanded}
        initial={false}
        animate={{ height: expanded ? measure.height || 'auto' : 0, opacity: expanded ? 1 : 0 }}
        transition={{
          height: { duration: reduced ? 0 : 0.4, ease: EASE },
          opacity: { duration: reduced ? 0 : expanded ? 0.3 : 0.14, ease: EASE },
        }}
        className="overflow-hidden sm:col-span-2"
      >
        <div ref={measure.ref} className="grid items-start gap-4 pt-1 pb-8 md:grid-cols-[1fr_11rem] md:gap-10">
          <p className="max-w-[68ch] text-pretty text-[15px] leading-[1.75] text-ink/90">{activity.story}</p>
          <p className="text-balance font-mono text-[11.5px] leading-relaxed text-sage md:border-l md:border-hairline md:pl-5">
            {activity.meta}
          </p>
        </div>
      </motion.div>
    </li>
  )
}

function HobbyStories({ onSound }: Pick<AboutSectionProps, 'onSound'>) {
  const [expandedHobby, setExpandedHobby] = useState<string | null>('snowboarding')
  return (
    // Each story unfolds directly under its teaser on phones and across the pair on wider screens.
    <ul role="list" className="grid gap-x-9 border-b border-hairline sm:grid-flow-row-dense sm:grid-cols-2">
      {hobbyList.map(activity => (
        <HobbyCard
          key={activity.id}
          activity={activity}
          expanded={expandedHobby === activity.id}
          onToggle={() => {
            onSound?.('tick')
            setExpandedHobby(current => current === activity.id ? null : activity.id)
          }}
        />
      ))}
    </ul>
  )
}

export function AboutSection({ projects, onSelectProject, onSound, onNavigate }: AboutSectionProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const regionRef = useRef<HTMLDivElement>(null)
  const stackRef = useRef<HTMLDivElement>(null)
  // Set when a pick opens the strip from closed: once it has finished unfolding, bring it into view.
  const reveal = useRef(false)
  const reduced = useReducedMotion()
  const measure = useMeasuredHeight()

  const programHasYears = /20\d\d/.test(profile.program)

  const sources = useMemo(() => buildSources(projects), [projects])
  const proof = useMemo(() => {
    const table = new Map<string, Proof[]>()
    for (const group of profile.skills) {
      for (const skill of group.items) table.set(skill, proofFor(skill, sources))
    }
    return table
  }, [sources])

  const matches = selected ? (proof.get(selected) ?? []) : []
  const pattern = useMemo(() => (selected ? patternFor(selected) : null), [selected])

  function choose(skill: string) {
    onSound?.('tick')
    reveal.current = selected === null
    setSelected(current => (current === skill ? null : skill))
  }

  const settle = useCallback(() => {
    const region = regionRef.current
    // The first completion of an opening strip is its empty frame; wait for the real height.
    if (!reveal.current || !region || region.offsetHeight < 40) return
    reveal.current = false

    // The strip sits below every skill row, often a screen below the pill that opened it. Bring up
    // its heading and first row of cards: enough to see the answer, not the whole strip, and never
    // so far that the pill slides under the nav. Scrolling is relative, so it works under Lenis.
    const box = region.getBoundingClientRect()
    const wanted = box.top + Math.min(box.height, 340) + 32 - window.innerHeight
    const pill = stackRef.current?.querySelector<HTMLElement>('button[aria-pressed="true"]')
    const room = pill ? pill.getBoundingClientRect().top - (navHeight() + 24) : wanted
    const distance = Math.min(wanted, room)
    if (distance > 8) window.scrollBy({ top: distance, behavior: reduced ? 'auto' : 'smooth' })
  }, [reduced])

  function viewExperience(id: string) {
    const target = `experience-${id}`
    if (onNavigate) onNavigate(target)
    else document.getElementById(target)?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
  }

  const engineeringRoles = experience.filter(item => item.category !== 'leadership')
  const leadershipRoles = experience.filter(item => item.category === 'leadership')

  return (
    <section id="about" tabIndex={-1} aria-labelledby="about-title">
      <div className="mx-auto max-w-[84rem] px-5 pt-24 pb-24 sm:px-8 lg:px-12 lg:pt-36 lg:pb-36">
        <h2 id="about-title" className="font-serif text-display tracking-[-0.03em] text-ink">
          About
        </h2>

        <div className="mt-14 space-y-16 lg:mt-20 lg:space-y-24">
          <Group id="about-experience" label="Engineering experience">
            <div className="space-y-16">
              {engineeringRoles.map(item => (
                <article
                  key={item.id}
                  id={`experience-${item.id}`}
                  tabIndex={-1}
                  aria-labelledby={`${item.id}-title`}
                  className="scroll-mt-24"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                    <OrganizationTitle id={`${item.id}-title`} value={item.organization} />
                    <p className="font-mono text-[12px] tabular-nums text-muted">{item.period}</p>
                  </div>
                  <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <p className="text-[15px] font-medium text-ink">{item.role}</p>
                    {item.location && <p className="text-[13px] text-muted">{item.location}</p>}
                  </div>

                  <p className="mt-6 max-w-[62ch] text-pretty text-base leading-[1.75] text-ink/90">{item.summary}</p>

                  {item.myOwnership && (
                    <div className="mt-7 border-t border-hairline pt-6">
                      <OwnershipNote ownership={item.myOwnership} />
                    </div>
                  )}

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

                  {item.stack.length > 0 && (
                    <p className="mt-6 max-w-[60ch] font-mono text-[12.5px] leading-[1.9] text-muted">
                      <span className="sr-only">Stack: </span>
                      {item.stack.join(', ')}
                    </p>
                  )}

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

          {leadershipRoles.length > 0 && (
            <Group id="about-leadership" label="Leadership & teaching">
              <div className="grid gap-x-10 gap-y-12 md:grid-cols-2">
                {leadershipRoles.map(item => (
                  <article
                    key={item.id}
                    id={`experience-${item.id}`}
                    tabIndex={-1}
                    aria-labelledby={`${item.id}-title`}
                    className="flex min-w-0 flex-col border-t border-hairline pt-5 scroll-mt-24"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-mono text-[11.5px] text-muted">
                      <span className="tabular-nums">{item.period}</span>
                      {item.metric && <span className="font-medium text-sage">{item.metric}</span>}
                    </div>
                    <h4
                      id={`${item.id}-title`}
                      className="mt-3 text-balance font-serif text-[clamp(1.625rem,1.25rem+1.2vw,2.25rem)] leading-[1.04] tracking-[-0.02em] text-ink"
                    >
                      {item.organization}
                    </h4>
                    <p className="mt-2 text-[14.5px] font-medium text-ink">{item.role}</p>
                    {item.location && <p className="mt-0.5 text-[12.5px] text-muted">{item.location}</p>}

                    {item.highlights.length > 0 && (
                      <ul role="list" className="mt-5 space-y-3 border-t border-hairline pt-4">
                        {item.highlights.map(highlight => (
                          <li key={highlight} className="flex gap-3">
                            <span aria-hidden="true" className="mt-[0.76em] h-px w-3 shrink-0 bg-accent" />
                            <span className="text-pretty text-[14px] leading-[1.65] text-ink/90">{highlight}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            </Group>
          )}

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
            <div
              ref={stackRef}
              onKeyDown={event => {
                if (event.key === 'Escape' && selected) {
                  event.stopPropagation()
                  setSelected(null)
                }
              }}
            >
              <dl>
                {profile.skills.map(group => (
                  <div
                    key={group.label}
                    className="grid gap-x-8 gap-y-3 border-b border-hairline py-4 sm:grid-cols-[11.5rem_minmax(0,1fr)]"
                  >
                    <dt className="pt-1.5 text-[13px] font-medium text-muted">{group.label}</dt>
                    <dd>
                      <ul role="list" className="flex flex-wrap gap-2">
                        {group.items.map(skill => {
                          const count = proof.get(skill)?.length ?? 0
                          const active = selected === skill
                          return (
                            <li key={skill}>
                              <button
                                type="button"
                                aria-pressed={active}
                                aria-controls={active ? 'stack-proof' : undefined}
                                data-cursor="FILTER"
                                data-empty={count === 0}
                                onClick={() => choose(skill)}
                                className="skill"
                              >
                                {skill}
                                {count > 0 && <span aria-hidden="true" className="skill-count">{count}</span>}
                                <span className="sr-only">
                                  {count === 0 ? ', not in a featured project yet' : `, ${count} ${count === 1 ? 'match' : 'matches'}`}
                                </span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="mt-4 text-[13px] leading-relaxed text-muted">
                Select a skill to see the project or role that shows it.
              </p>

              <AnimatePresence initial={false}>
                {selected && pattern && (
                  <motion.div
                    key="proof"
                    ref={regionRef}
                    id="stack-proof"
                    role="region"
                    aria-label={`Where I used ${selected}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: measure.height, opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ height: { duration: 0.5, ease: EASE }, opacity: { duration: 0.28, ease: EASE } }}
                    onAnimationComplete={settle}
                    // Room on both sides for focus rings, which an overflow clip would otherwise shave off.
                    className="-mx-2 mt-6 overflow-hidden px-2"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={selected}
                        ref={measure.ref}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.34, ease: EASE } }}
                        exit={{ opacity: 0, transition: { duration: 0.12 } }}
                        className="pt-2 pb-2"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t border-ink pt-5">
                          <h4 className="font-serif text-[1.5rem] leading-none tracking-[-0.01em] text-ink italic">
                            Where I used <span className="text-accent-fg not-italic">{selected}</span>
                          </h4>
                          <button
                            type="button"
                            data-cursor="FILTER"
                            onClick={() => {
                              onSound?.('tick')
                              setSelected(null)
                            }}
                            className="link-rule inline-flex items-center gap-1.5 text-[13.5px] text-muted transition-colors duration-200 hover:text-ink"
                          >
                            Clear filter
                            <X size={13} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>

                        {matches.length > 0 ? (
                          <ul role="list" className="mt-6 grid gap-x-10 gap-y-9 md:grid-cols-2">
                            {matches.map(match => (
                              <ProofCard
                                key={match.source.id}
                                proof={match}
                                pattern={pattern}
                                onOpenProject={onSelectProject}
                                onViewExperience={viewExperience}
                              />
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-6 max-w-[52ch] text-pretty text-[15px] leading-relaxed text-muted">
                            No featured project or role lists {selected} yet.
                          </p>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Says what a pick did. Silent until one is made. */}
              <p role="status" className="sr-only">
                {selected &&
                  (matches.length > 0
                    ? `${selected}: ${matches.length} ${matches.length === 1 ? 'match' : 'matches'}, shown below.`
                    : `${selected}: no featured project or role lists it yet.`)}
              </p>
            </div>
          </Group>

          <Group id="about-journey" label="The path here">
            <Journey onSound={onSound} />
          </Group>

          <Group id="about-off-the-clock" label="Off the clock">
            <HobbyStories onSound={onSound} />
          </Group>
        </div>
      </div>
    </section>
  )
}
