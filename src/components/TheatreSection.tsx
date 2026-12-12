import { memo, useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type MotionStyle,
} from 'motion/react'
import { ArrowRight } from 'lucide-react'
import type { Film, SoundCue } from '@/types/portfolio'

type TheatreSectionProps = {
  films: Film[]
  onSelectFilm: (film: Film) => void
  /** Tactile cues; the page decides whether anything is audible. */
  onSound?: (cue: SoundCue) => void
}

type Program = 'all' | 'lifetime' | 'pick'
type View = 'wall' | 'index'

const EASE = [0.22, 1, 0.36, 1] as const
// Critically damped: the underline lands without a wobble.
const INDICATOR = { type: 'spring', stiffness: 520, damping: 44, mass: 0.8 } as const
/** Degrees of lean at the poster's edge. Enough to feel physical, not enough to feel like a toy. */
const MAX_TILT = 8
/** The projector's own colour: warm brass, used whenever no film is under the pointer. */
const BRASS = '212 163 89'
/** The projector at rest. A film under the pointer lights the room to full. */
const HOUSE_LIGHT = 0.8

/** The three Index grids: rank, title, director, year, format, tag. Rows and head share them. */
const LEDGER_COLUMNS =
  'grid-cols-[2.75rem_minmax(0,1fr)] md:grid-cols-[3.25rem_minmax(0,1fr)_9.5rem_3.25rem_8rem] xl:grid-cols-[3.25rem_minmax(0,1fr)_9.5rem_3.25rem_8rem_5.5rem]'

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const smoothstep = (value: number) => {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}
/** Pull quotes arrive with or without their own quote marks; the page supplies the marks. */
const stripQuotes = (text: string) => text.trim().replace(/^[“”"']+|[“”"']+$/g, '')
const paragraphs = (text: string) => text.split(/\n{2,}/).map(part => part.trim()).filter(Boolean)
/** A runtime reads as a duration ("127 min"); a placeholder such as "2026 Release" is left off. */
const asDuration = (runtime: string) => (/^\d+\s*(min|h)/i.test(runtime.trim()) ? runtime.trim() : '')
/** "2.55:1 · CinemaScope" → the ratio and the medium, so the Index can stack them like a spec sheet. */
function splitFormat(format?: string) {
  const [ratio = '', ...rest] = (format ?? '').split(/\s+·\s+/)
  return { ratio, medium: rest.join(' · ') }
}

type Mood = {
  film: Film | null
  engage: (film: Film) => void
  release: () => void
}

/**
 * Which film the room is lit for: the one under the pointer or the keyboard focus. Leaving is
 * deferred a beat so crossing the gap between two posters hands the light from one to the next
 * instead of dipping back to brass in between.
 */
function useMood(): Mood {
  const [film, setFilm] = useState<Film | null>(null)
  const pending = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(pending.current), [])

  const engage = useCallback((next: Film) => {
    window.clearTimeout(pending.current)
    setFilm(next)
  }, [])
  const release = useCallback(() => {
    window.clearTimeout(pending.current)
    pending.current = window.setTimeout(() => setFilm(null), 140)
  }, [])

  return { film, engage, release }
}

/**
 * The poster leans toward the pointer and a diagonal gloss slides across it. Everything is written
 * straight to the DOM from one requestAnimationFrame per frame: no React state, no re-render, and
 * only transform and opacity ever change, so it stays on the compositor.
 *
 * Handlers go on the whole card (the click overlay covers the poster), while the leaning is measured
 * against the poster's own untransformed box so it never feeds back into itself.
 */
function useTilt() {
  const reduced = useReducedMotion()
  const surface = useRef<HTMLElement>(null)
  const frame = useRef<HTMLElement>(null)
  const sheen = useRef<HTMLElement>(null)
  const pointer = useRef({ x: 0, y: 0 })
  const raf = useRef(0)

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const paint = useCallback(() => {
    raf.current = 0
    const box = surface.current?.getBoundingClientRect()
    const leaning = frame.current
    if (!box || !leaning || box.width === 0) return
    const px = clamp01((pointer.current.x - box.left) / box.width)
    const py = clamp01((pointer.current.y - box.top) / box.height)
    const rx = ((0.5 - py) * 2 * MAX_TILT).toFixed(2)
    const ry = ((px - 0.5) * 2 * MAX_TILT).toFixed(2)
    leaning.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) scale3d(1.03, 1.03, 1)`
    // The light stays put while the surface turns, so the gloss travels against the pointer.
    if (sheen.current) sheen.current.style.transform = `translate3d(${((0.5 - px) * 48).toFixed(2)}%, 0, 0)`
  }, [])

  const usable = (event: PointerEvent<HTMLElement>) => !reduced && event.pointerType !== 'touch'

  const handlers = {
    onPointerEnter(event: PointerEvent<HTMLElement>) {
      if (usable(event)) surface.current?.setAttribute('data-tilting', 'true')
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (!usable(event)) return
      pointer.current = { x: event.clientX, y: event.clientY }
      if (!raf.current) raf.current = requestAnimationFrame(paint)
    },
    onPointerLeave() {
      cancelAnimationFrame(raf.current)
      raf.current = 0
      surface.current?.removeAttribute('data-tilting')
      if (frame.current) frame.current.style.transform = ''
      if (sheen.current) sheen.current.style.transform = ''
    },
  }

  return { surface, frame, sheen, handlers, reduced }
}

/**
 * The theatrical poster itself: leaning frame, gloss, and a veil that lifts like house lights.
 * The veil is the room's first reveal. Once the visitor starts driving the controls the posters
 * simply arrive, so the lights are not dimmed again on every filter.
 */
function PosterImage({ film, tilt, delay, veil }: {
  film: Film
  tilt: ReturnType<typeof useTilt>
  delay: number
  veil: boolean
}) {
  return (
    <span ref={tilt.surface} className="poster-surface relative block">
      <span ref={tilt.frame} className="poster-frame block">
        <img
          src={film.poster}
          alt={`${film.title} (${film.year}) theatrical poster`}
          width={900}
          height={1350}
          loading="eager"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
        <span ref={tilt.sheen} aria-hidden="true" className="poster-sheen" />
        {!tilt.reduced && veil && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#0c0b0a] will-change-[opacity]"
            initial={{ opacity: 0.94 }}
            whileInView={{ opacity: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1.5, ease: EASE, delay }}
          />
        )}
      </span>
    </span>
  )
}

type CardProps = {
  film: Film
  onOpen: (film: Film) => void
  onEngage: (film: Film) => void
  onRelease: () => void
}

const FilmCard = memo(function FilmCard({ film, index, tied, tieStart, veil, onOpen, onEngage, onRelease }: CardProps & {
  index: number
  tied: boolean
  /** The first of two tied films: its rule runs on through the gutter into its partner's. */
  tieStart: boolean
  veil: boolean
}) {
  const tilt = useTilt()

  return (
    <li
      data-cursor="SCREEN"
      className="film-card relative flex flex-col"
      onPointerEnter={event => {
        tilt.handlers.onPointerEnter(event)
        if (event.pointerType !== 'touch') onEngage(film)
      }}
      onPointerMove={tilt.handlers.onPointerMove}
      onPointerLeave={() => {
        tilt.handlers.onPointerLeave()
        onRelease()
      }}
      onFocus={event => {
        if (event.target.matches(':focus-visible')) onEngage(film)
      }}
      onBlur={onRelease}
    >
      {/* Rank row. The numeral is brass; a tie is drawn as one rule joining two posters. */}
      <div className="flex items-end gap-3 pb-4">
        <span className="font-serif text-[3.75rem] leading-[0.74] tracking-[-0.03em] text-brass" aria-hidden="true">
          {film.rank}
        </span>
        {tied && <span className="font-serif text-[1.125rem] leading-none text-muted italic" aria-hidden="true">Tie</span>}
        <span
          aria-hidden="true"
          className={`mb-[0.2rem] h-px min-w-4 flex-1 bg-[rgb(241_237_230/0.22)] ${tieStart ? 'sm:-mr-6 lg:-mr-7' : ''}`}
        />
      </div>

      <PosterImage film={film} tilt={tilt} delay={index * 0.14} veil={veil} />

      <p className="mt-5 font-mono text-[12px] text-muted">
        {film.director}, {film.year}
      </p>
      {/* The heading stays just the title; the rank and what the button does ride along as its description. */}
      <h4 className="mt-1.5 font-serif text-[2.125rem] leading-[1.02] tracking-[-0.015em] text-ink">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-describedby={`${film.id}-hint`}
          onClick={event => {
            event.currentTarget.focus({ preventScroll: true })
            onOpen(film)
          }}
          className="card-link text-left"
        >
          {film.title}
        </button>
      </h4>
      <span id={`${film.id}-hint`} className="sr-only">
        Lifetime number {Number(film.rank)}{tied ? ', tied' : ''}. Opens my screening notes.
      </span>
      <p className="mt-3 line-clamp-2 font-serif text-[1.0625rem] leading-[1.35] text-muted italic">
        “{stripQuotes(film.famousQuote?.line ?? film.pullQuote)}”
      </p>
      {film.famousQuote && (
        <p className="mt-1.5 font-mono text-[10.5px] tracking-[0.12em] text-brass/80 uppercase">
          — {film.famousQuote.speaker}
        </p>
      )}
    </li>
  )
})

/** This year's pick: wide, unhurried, and given the room to say what it means. */
function Spotlight({ film, veil, onOpen, onEngage, onRelease }: CardProps & { veil: boolean }) {
  const tilt = useTilt()
  const take = paragraphs(film.thoughts)
  const runtime = asDuration(film.runtime)

  return (
    <div
      className="grid items-center gap-10 lg:grid-cols-12 lg:gap-x-14"
      onPointerEnter={event => {
        if (event.pointerType !== 'touch') onEngage(film)
      }}
      onPointerLeave={onRelease}
      onFocus={event => {
        if (event.target.matches(':focus-visible')) onEngage(film)
      }}
      onBlur={onRelease}
    >
      <div className="lg:col-span-4">
        {/* A mouse target only: the button beside the text is the keyboard route to the same notes. */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          data-cursor="SCREEN"
          onClick={() => onOpen(film)}
          className="block w-full max-w-[22rem]"
          {...tilt.handlers}
        >
          <PosterImage film={film} tilt={tilt} delay={0.1} veil={veil} />
        </button>
      </div>

      <div className="lg:col-span-7 lg:col-start-6">
        <p className="font-mono text-[11px] tracking-[0.18em] text-brass uppercase">{film.badge || '2026 Favorite'}</p>
        <h4 className="mt-5 text-balance font-serif text-feature tracking-[-0.025em] text-ink">{film.title}</h4>
        <p className="mt-4 font-mono text-[12.5px] text-muted">
          {film.director}, {film.year}
          {runtime && <>, <span className="whitespace-nowrap">{runtime}</span></>}
        </p>
        {film.famousQuote && (
          <figure className="mt-7 border-l border-brass/50 pl-4">
            <blockquote className="font-serif text-[1.45rem] leading-[1.2] text-ink italic">
              “{stripQuotes(film.famousQuote.line)}”
            </blockquote>
            <figcaption className="mt-1.5 font-mono text-[10.5px] tracking-[0.14em] text-brass/85 uppercase">
              — {film.famousQuote.speaker}
            </figcaption>
          </figure>
        )}
        <div className="mt-7 max-w-[58ch] space-y-4 text-pretty text-base leading-[1.75] text-ink/85">
          {take.map(paragraph => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <button
          type="button"
          aria-haspopup="dialog"
          data-cursor="SCREEN"
          onClick={event => {
            event.currentTarget.focus({ preventScroll: true })
            onOpen(film)
          }}
          className="btn btn-outline group/notes mt-9"
        >
          Read screening notes
          <span className="sr-only"> for {film.title}</span>
          <ArrowRight
            size={15}
            strokeWidth={1.75}
            aria-hidden="true"
            className="transition-transform duration-300 ease-out group-hover/notes:translate-x-1"
          />
        </button>
      </div>
    </div>
  )
}

function ActHeading({ act, title }: { act: string; title: string }) {
  return (
    <div className="flex items-baseline gap-5 border-t border-hairline pt-5">
      <span className="font-mono text-[11px] tracking-[0.18em] text-brass uppercase">{act}</span>
      <h3 className="font-serif text-[clamp(1.5rem,1.2rem+0.9vw,2rem)] leading-none text-ink italic">{title}</h3>
    </div>
  )
}

/**
 * The editorial control bar: which reels, and how to look at them. Two groups of small mono tabs
 * between hairlines. The pressed tab carries a brass underline that glides to the next one.
 */
function ControlBar({ program, view, counts, onProgram, onView }: {
  program: Program
  view: View
  counts: Record<Program, number>
  onProgram: (next: Program) => void
  onView: (next: View) => void
}) {
  // `short` is what a phone shows, so the three programs share one row instead of wrapping.
  const programs = ([
    { id: 'all', label: 'All reels', short: 'All' },
    { id: 'lifetime', label: 'Lifetime top 3', short: 'Top 3' },
    { id: 'pick', label: '2026 pick', short: '2026' },
  ] as const).filter(item => item.id === 'all' || counts[item.id] > 0)
  const views = [
    { id: 'wall', label: 'Poster wall' },
    { id: 'index', label: 'Screening index' },
  ] as const

  return (
    <div className="mt-14 flex flex-wrap items-center justify-between gap-x-10 gap-y-1 border-y border-hairline lg:mt-20">
      <div role="group" aria-label="Program" className="flex flex-wrap items-center gap-x-7">
        {programs.map(item => {
          const active = program === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              data-cursor="REEL"
              onClick={() => onProgram(item.id)}
              className="tab"
            >
              <span aria-hidden="true">
                <span className="sm:hidden">{item.short}</span>
                <span className="max-sm:hidden">{item.label}</span>
              </span>
              <span aria-hidden="true" className="tabular-nums">({counts[item.id]})</span>
              <span className="sr-only">{item.label}, {counts[item.id]} {counts[item.id] === 1 ? 'film' : 'films'}</span>
              {active && (
                <motion.span
                  layoutId="theatre-program"
                  transition={INDICATOR}
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-1.5 h-px bg-brass"
                />
              )}
            </button>
          )
        })}
      </div>

      <div role="group" aria-label="View" className="flex flex-wrap items-center gap-x-7">
        {views.map(item => {
          const active = view === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              data-cursor="VIEW"
              onClick={() => onView(item.id)}
              className="tab"
            >
              {item.label}
              {active && (
                <motion.span
                  layoutId="theatre-view"
                  transition={INDICATOR}
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-1.5 h-px bg-brass"
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** The theatrical 4-up of Act I and this year's spotlight in Act II, whichever the program shows. */
function PosterWall({ lifetime, spotlight, program, rankCounts, veil, onOpen, onEngage, onRelease }: {
  lifetime: Film[]
  spotlight?: Film
  program: Program
  rankCounts: Record<string, number>
  veil: boolean
  onOpen: (film: Film) => void
  onEngage: (film: Film) => void
  onRelease: () => void
}) {
  const showLifetime = program !== 'pick' && lifetime.length > 0
  const showSpotlight = program !== 'lifetime' && spotlight !== undefined

  return (
    <div>
      {showLifetime && (
        <div>
          <ActHeading act="Act I" title="Lifetime top three" />
          <ul
            role="list"
            aria-label="Lifetime top three"
            className="mt-10 grid grid-cols-1 gap-x-6 gap-y-16 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-7"
          >
            {lifetime.map((film, index) => (
              <FilmCard
                key={film.id}
                film={film}
                index={index}
                tied={rankCounts[film.rank] > 1}
                tieStart={rankCounts[film.rank] > 1 && lifetime[index + 1]?.rank === film.rank}
                veil={veil}
                onOpen={onOpen}
                onEngage={onEngage}
                onRelease={onRelease}
              />
            ))}
          </ul>
        </div>
      )}

      {showSpotlight && (
        <div className={showLifetime ? 'mt-24 lg:mt-36' : undefined}>
          <ActHeading act="Act II" title="This year’s pick" />
          <div className="mt-12 lg:mt-14">
            <Spotlight film={spotlight} veil={veil} onOpen={onOpen} onEngage={onEngage} onRelease={onRelease} />
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * The Screening Index: a ledger in the manner of a Criterion booklet. Rank, title, director, year,
 * format, tag, one row per film. The row under the pointer (or the keyboard) is the one that
 * counts: the others step back, and on a desktop the poster and my line on the film glide into the
 * frame at the right. The frame is decoration, so it is hidden from assistive tech; every row
 * already says everything it shows.
 */
function ScreeningIndex({ films, rankCounts, onOpen, onEngage, onRelease }: {
  films: Film[]
  rankCounts: Record<string, number>
  onOpen: (film: Film) => void
  onEngage: (film: Film) => void
  onRelease: () => void
}) {
  const [previewId, setPreviewId] = useState(films[0]?.id)
  const [engagedId, setEngagedId] = useState<string | null>(null)
  const preview = films.find(film => film.id === previewId) ?? films[0]

  const engage = (film: Film) => {
    setPreviewId(film.id)
    setEngagedId(film.id)
    onEngage(film)
  }
  const release = (film: Film) => {
    setEngagedId(current => (current === film.id ? null : current))
    onRelease()
  }

  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-8">
        <div
          aria-hidden="true"
          className={`hidden gap-x-5 border-b border-hairline pb-3 font-mono text-[10.5px] tracking-[0.16em] text-muted uppercase md:grid ${LEDGER_COLUMNS}`}
        >
          <span>Rank</span>
          <span>Title</span>
          <span>Director</span>
          <span>Year</span>
          <span>Format</span>
          <span className="hidden text-right xl:block">Tag</span>
        </div>

        <ul role="list" aria-label="Screening index" data-engaged={engagedId !== null} className="ledger">
          {films.map(film => {
            const { ratio, medium } = splitFormat(film.format)
            const tied = rankCounts[film.rank] > 1
            return (
              <li key={film.id}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={`${film.title}, ${film.director}, ${film.year}. Opens my screening notes.`}
                  data-cursor="SCREEN"
                  data-active={engagedId === film.id}
                  onClick={event => {
                    event.currentTarget.focus({ preventScroll: true })
                    onOpen(film)
                  }}
                  onPointerEnter={event => {
                    if (event.pointerType !== 'touch') engage(film)
                  }}
                  onPointerLeave={() => release(film)}
                  onFocus={event => {
                    if (event.target.matches(':focus-visible')) engage(film)
                  }}
                  onBlur={() => release(film)}
                  className={`ledger-row ${LEDGER_COLUMNS}`}
                >
                  <span aria-hidden="true" className="font-serif text-[1.75rem] leading-none tracking-[-0.02em] text-brass tabular-nums">
                    {film.rank}
                    {tied && <span className="mt-1.5 block text-[0.8125rem] leading-none tracking-normal text-muted italic">tie</span>}
                  </span>
                  <span aria-hidden="true" className="ledger-title min-w-0">
                    <span className="block text-balance font-serif text-[clamp(1.5rem,1.15rem+0.9vw,2.125rem)] leading-[1.05] tracking-[-0.015em] text-ink">
                      {film.title}
                    </span>
                    <span className="mt-1.5 block font-mono text-[11.5px] leading-snug text-muted md:hidden">
                      {film.director}, {film.year}
                      {film.format && <> · {film.format}</>}
                    </span>
                  </span>
                  <span aria-hidden="true" className="hidden text-[13.5px] leading-snug text-ink/85 md:block">{film.director}</span>
                  <span aria-hidden="true" className="hidden font-mono text-[12.5px] tabular-nums text-muted md:block">{film.year}</span>
                  <span aria-hidden="true" className="hidden font-mono text-[11.5px] leading-snug text-muted md:block">
                    {ratio}
                    {medium && <span className="block">{medium}</span>}
                  </span>
                  <span aria-hidden="true" className="hidden text-right font-mono text-[11.5px] text-muted xl:block">
                    {film.tags[0]}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      {preview && (
        <aside aria-hidden="true" className="hidden lg:col-span-4 lg:block">
          <div className="lg:sticky lg:top-[calc(var(--nav-height)+2rem)]">
            <div className="relative aspect-[2/3] w-full max-w-[18.5rem] overflow-hidden rounded-[3px] bg-[#1a1815] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1),0_34px_44px_-30px_rgb(0_0_0/0.95)]">
              <AnimatePresence initial={false}>
                <motion.img
                  key={preview.id}
                  src={preview.poster}
                  alt=""
                  width={900}
                  height={1350}
                  decoding="async"
                  initial={{ opacity: 0, scale: 1.045 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.55, ease: EASE }}
                  className="absolute inset-0 size-full object-cover"
                />
              </AnimatePresence>
              <span className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]" />
            </div>

            <div className="mt-7 min-h-[9.5rem] max-w-[24rem]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.figure
                  key={preview.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.34, ease: EASE } }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  className="m-0"
                >
                  <blockquote className="font-serif text-[1.4rem] leading-[1.22] tracking-[-0.005em] text-ink italic">
                    “{stripQuotes(preview.pullQuote)}”
                  </blockquote>
                  <figcaption className="mt-3 font-mono text-[11.5px] text-muted">William Li on {preview.title}</figcaption>
                </motion.figure>
              </AnimatePresence>
            </div>
          </div>
        </aside>
      )}
    </div>
  )
}

export function TheatreSection({ films, onSelectFilm, onSound }: TheatreSectionProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const curtainRef = useRef<HTMLDivElement>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [program, setProgram] = useState<Program>('all')
  const [view, setView] = useState<View>('wall')
  // Once the visitor drives the controls the house lights stay up: no re-dimming on every filter.
  const [driven, setDriven] = useState(false)
  const mood = useMood()

  // Single IntersectionObserver-gated GPU scroll driver:
  // Drives both the house-lights curtain (.cinema-curtain) and overhead projector (.theatre-sky__veil)
  // via compositor-only opacity with zero Framer Motion useScroll overhead and zero <html> root style
  // invalidation. Dark mode never needs to switch ink as the curtain moves.
  useEffect(() => {
    const section = sectionRef.current
    const curtain = curtainRef.current
    const veil = veilRef.current
    if (!section || !curtain || !veil) return

    const motionPref = window.matchMedia('(prefers-reduced-motion: reduce)')
    const header = document.querySelector<HTMLElement>('.page-shell > header')
    const about = document.getElementById('about')
    const contactShell = document.getElementById('contact-shell')
    const contact = document.getElementById('contact')
    let dark = document.documentElement.classList.contains('dark')
    let raf = 0
    let near = false
    let headerInk = false
    let theatreInk = false
    let aboutInk = false
    let contactInk = false
    let lastAtmosphere = -1
    let lastNearTop = false
    let lastNearBottom = false

    function setFlag(el: HTMLElement | null, on: boolean) {
      if (!el) return
      if (on) el.dataset.cinemaInk = 'true'
      else delete el.dataset.cinemaInk
    }

    function applyInk(active: boolean, nearTop: boolean, nearBottom: boolean) {
      const wantHeader = active && !dark
      const wantAbout = wantHeader && nearTop
      const wantContact = wantHeader && nearBottom
      ;(window as { __theatreCinema?: boolean }).__theatreCinema = active
      if (wantHeader !== headerInk) {
        headerInk = wantHeader
        setFlag(header, wantHeader)
      }
      if (wantHeader !== theatreInk) {
        theatreInk = wantHeader
        setFlag(section, wantHeader)
      }
      if (wantAbout !== aboutInk) {
        aboutInk = wantAbout
        setFlag(about, wantAbout)
      }
      if (wantContact !== contactInk) {
        contactInk = wantContact
        setFlag(contactShell, wantContact)
        setFlag(contact, wantContact)
      }
    }

    function sync() {
      raf = 0
      const rect = section!.getBoundingClientRect()
      const vh = window.innerHeight || 900
      let atmosphere: number
      if (motionPref.matches) {
        atmosphere = rect.top < vh * 0.54 && rect.bottom > vh * 0.36 ? 1 : 0
      } else {
        // Crisp 28% viewport fade avoids lingering mid-grey mush while preserving the smooth house-lights transition.
        const enter = smoothstep((vh * 0.72 - rect.top) / (vh * 0.28))
        const exit = smoothstep((vh * 0.44 - rect.bottom) / (vh * 0.28))
        atmosphere = enter * (1 - exit)
      }

      const quantized = atmosphere <= 0.002 ? 0 : atmosphere >= 0.998 ? 1 : Math.round(atmosphere * 200) / 200
      if (quantized !== lastAtmosphere) {
        lastAtmosphere = quantized
        const visible = quantized > 0 ? 'visible' : 'hidden'
        const opacity = String(quantized)
        curtain!.style.visibility = visible
        curtain!.style.opacity = opacity
        veil!.style.visibility = visible
        veil!.style.opacity = opacity
      }

      lastNearTop = rect.top > -vh * 0.35
      lastNearBottom = rect.bottom < vh * 1.35
      applyInk(quantized >= 0.5, lastNearTop, lastNearBottom)
    }

    function schedule() {
      if ((near || lastAtmosphere > 0) && !raf) raf = requestAnimationFrame(sync)
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting
        if (!raf) raf = requestAnimationFrame(sync)
      },
      { rootMargin: '110% 0px 110% 0px' },
    )
    const themeObserver = new MutationObserver(() => {
      dark = document.documentElement.classList.contains('dark')
      applyInk(lastAtmosphere >= 0.5, lastNearTop, lastNearBottom)
    })
    // Opening a story or filtering films moves the room's edges even without a scroll.
    const resize = new ResizeObserver(schedule)
    if (about) resize.observe(about)
    resize.observe(section)

    observer.observe(section)
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    motionPref.addEventListener('change', schedule)
    sync()

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      themeObserver.disconnect()
      resize.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      motionPref.removeEventListener('change', schedule)
      applyInk(false, false, false)
    }
  }, [])

  const lifetime = films.filter(film => film.isLifetimeTop3)
  const picks = films.filter(film => !film.isLifetimeTop3)
  const spotlight = picks[0]
  const counts: Record<Program, number> = { all: films.length, lifetime: lifetime.length, pick: picks.length }
  const shown = program === 'lifetime' ? lifetime : program === 'pick' ? picks : films
  const rankCounts = lifetime.reduce<Record<string, number>>((tally, film) => {
    tally[film.rank] = (tally[film.rank] ?? 0) + 1
    return tally
  }, {})

  const open = useCallback((film: Film) => {
    onSound?.('shutter')
    onSelectFilm(film)
  }, [onSelectFilm, onSound])

  function chooseProgram(next: Program) {
    if (next === program) return
    onSound?.('tick')
    setDriven(true)
    setProgram(next)
  }
  function chooseView(next: View) {
    if (next === view) return
    onSound?.('tick')
    setDriven(true)
    setView(next)
  }

  const moodRgb = mood.film?.moodRgb
  const lightKey = moodRgb ? mood.film?.id : 'brass'
  const lightStyle = { '--theatre-mood': moodRgb ?? BRASS } as CSSProperties

  return (
    <section
      ref={sectionRef}
      id="theatre"
      tabIndex={-1}
      aria-labelledby="theatre-title"
      className="theatre-room"
      style={moodRgb ? ({ '--theatre-mood': moodRgb } as CSSProperties) : undefined}
    >
      {/* GPU-composited house-lights curtain + overhead projector layer (unclipped, zero root repaint). */}
      <div ref={curtainRef} className="cinema-curtain" aria-hidden="true" />
      <div className="theatre-sky" aria-hidden="true">
        <div ref={veilRef} className="theatre-sky__veil">
          <AnimatePresence initial={false}>
            <motion.span
              key={lightKey}
              className="theatre-light"
              style={lightStyle as MotionStyle}
              initial={{ opacity: 0 }}
              animate={{ opacity: moodRgb ? 1 : HOUSE_LIGHT }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
          </AnimatePresence>
        </div>
      </div>

      <div className="mx-auto max-w-[84rem] px-5 pt-28 pb-28 sm:px-8 lg:px-12 lg:pt-40 lg:pb-40">
        <motion.header
          className="mx-auto max-w-4xl text-center"
          initial={reduced ? undefined : { opacity: 0, y: 24 }}
          whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <div className="mx-auto flex max-w-md items-center justify-center gap-4">
            <motion.span
              aria-hidden="true"
              className="h-px flex-1 origin-right bg-gradient-to-l from-brass/55 to-transparent"
              initial={reduced ? undefined : { scaleX: 0 }}
              whileInView={reduced ? undefined : { scaleX: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.95, ease: EASE, delay: 0.1 }}
            />
            <p className="shrink-0 font-mono text-[11px] tracking-[0.18em] text-brass uppercase">The Theatre · Personal Archive</p>
            <motion.span
              aria-hidden="true"
              className="h-px flex-1 origin-left bg-gradient-to-r from-brass/55 to-transparent"
              initial={reduced ? undefined : { scaleX: 0 }}
              whileInView={reduced ? undefined : { scaleX: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.95, ease: EASE, delay: 0.1 }}
            />
          </div>
          <h2 id="theatre-title" className="mt-7 text-balance font-serif text-display tracking-[-0.03em] text-ink">
            Films that stayed with me.
          </h2>
          <p className="mx-auto mt-7 max-w-[46ch] text-balance text-base leading-relaxed text-muted">
            My lifetime top three — and this year’s standout. Click any poster for my notes.
          </p>
        </motion.header>

        <ControlBar program={program} view={view} counts={counts} onProgram={chooseProgram} onView={chooseView} />

        <div className="mt-14 lg:mt-20">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${view}-${program}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.42, ease: EASE } }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.16, ease: EASE } }}
            >
              {view === 'wall' ? (
                <PosterWall
                  lifetime={lifetime}
                  spotlight={spotlight}
                  program={program}
                  rankCounts={rankCounts}
                  veil={!driven}
                  onOpen={open}
                  onEngage={mood.engage}
                  onRelease={mood.release}
                />
              ) : (
                <ScreeningIndex
                  films={shown}
                  rankCounts={rankCounts}
                  onOpen={open}
                  onEngage={mood.engage}
                  onRelease={mood.release}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Says what the controls did. Silent until they are used. */}
        <p role="status" className="sr-only">
          {driven && `Showing ${shown.length} ${shown.length === 1 ? 'film' : 'films'} as a ${view === 'wall' ? 'poster wall' : 'screening index'}.`}
        </p>
      </div>
    </section>
  )
}
