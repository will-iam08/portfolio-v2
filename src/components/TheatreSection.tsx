import { useCallback, useEffect, useRef } from 'react'
import type { PointerEvent } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import type { Film } from '@/types/portfolio'

type TheatreSectionProps = {
  films: Film[]
  onSelectFilm: (film: Film) => void
}

const EASE = [0.22, 1, 0.36, 1] as const
/** Degrees of lean at the poster's edge. Enough to feel physical, not enough to feel like a toy. */
const MAX_TILT = 8

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
/** Pull quotes arrive with or without their own quote marks; the page supplies the marks. */
const stripQuotes = (text: string) => text.trim().replace(/^[“”"']+|[“”"']+$/g, '')
const paragraphs = (text: string) => text.split(/\n{2,}/).map(part => part.trim()).filter(Boolean)
/** A runtime reads as a duration ("127 min"); a placeholder such as "2026 Release" is left off. */
const asDuration = (runtime: string) => (/^\d+\s*(min|h)/i.test(runtime.trim()) ? runtime.trim() : '')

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

/** The theatrical poster itself: leaning frame, gloss, and a veil that lifts like house lights. */
function PosterImage({ film, tilt, delay }: {
  film: Film
  tilt: ReturnType<typeof useTilt>
  delay: number
}) {
  return (
    <span ref={tilt.surface} className="poster-surface relative block">
      <span ref={tilt.frame} className="poster-frame block">
        <img
          src={film.poster}
          alt={`${film.title} (${film.year}) theatrical poster`}
          width={900}
          height={1350}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
        <span ref={tilt.sheen} aria-hidden="true" className="poster-sheen" />
        {!tilt.reduced && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#0c0b0a]"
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

function FilmCard({ film, index, tied, tieStart, onSelect }: {
  film: Film
  index: number
  tied: boolean
  /** The first of two tied films: its rule runs on through the gutter into its partner's. */
  tieStart: boolean
  onSelect: (film: Film) => void
}) {
  const tilt = useTilt()

  return (
    <li
      data-cursor="SCREEN"
      className="film-card relative flex flex-col"
      {...tilt.handlers}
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

      <PosterImage film={film} tilt={tilt} delay={index * 0.14} />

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
            onSelect(film)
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
        “{stripQuotes(film.pullQuote)}”
      </p>
    </li>
  )
}

/** This year's pick: wide, unhurried, and given the room to say what it means. */
function Spotlight({ film, onSelect }: { film: Film; onSelect: (film: Film) => void }) {
  const tilt = useTilt()
  const take = paragraphs(film.thoughts)
  const runtime = asDuration(film.runtime)

  return (
    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-x-14">
      <div className="lg:col-span-4">
        {/* A mouse target only: the button beside the text is the keyboard route to the same notes. */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          data-cursor="SCREEN"
          onClick={() => onSelect(film)}
          className="block w-full max-w-[22rem]"
          {...tilt.handlers}
        >
          <PosterImage film={film} tilt={tilt} delay={0.1} />
        </button>
      </div>

      <div className="lg:col-span-7 lg:col-start-6">
        <p className="font-mono text-[11px] tracking-[0.18em] text-brass uppercase">{film.badge || '2026 Favorite'}</p>
        <h4 className="mt-5 text-balance font-serif text-feature tracking-[-0.025em] text-ink">{film.title}</h4>
        <p className="mt-4 font-mono text-[12.5px] text-muted">
          {film.director}, {film.year}
          {runtime && <>, <span className="whitespace-nowrap">{runtime}</span></>}
        </p>
        <div className="mt-8 max-w-[58ch] space-y-4 text-pretty text-base leading-[1.75] text-ink/85">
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
            onSelect(film)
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

export function TheatreSection({ films, onSelectFilm }: TheatreSectionProps) {
  const lifetime = films.filter(film => film.isLifetimeTop3)
  const spotlight = films.find(film => !film.isLifetimeTop3)
  const rankCounts = lifetime.reduce<Record<string, number>>((counts, film) => {
    counts[film.rank] = (counts[film.rank] ?? 0) + 1
    return counts
  }, {})

  return (
    <section id="theatre" tabIndex={-1} aria-labelledby="theatre-title" className="theatre-room overflow-x-clip">
      <div className="mx-auto max-w-[84rem] px-5 pt-28 pb-28 sm:px-8 lg:px-12 lg:pt-40 lg:pb-40">
        <header className="mx-auto max-w-4xl text-center">
          <p className="font-mono text-[11px] tracking-[0.18em] text-brass uppercase">The Theatre · Personal Archive</p>
          <h2 id="theatre-title" className="mt-7 text-balance font-serif text-display tracking-[-0.03em] text-ink">
            Films that stayed with me.
          </h2>
          <p className="mx-auto mt-7 max-w-[46ch] text-balance text-base leading-relaxed text-muted">
            My lifetime top three — and this year’s standout. Click any poster for my notes.
          </p>
        </header>

        {lifetime.length > 0 && (
          <div className="mt-20 lg:mt-28">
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
                  onSelect={onSelectFilm}
                />
              ))}
            </ul>
          </div>
        )}

        {spotlight && (
          <div className="mt-24 lg:mt-36">
            <ActHeading act="Act II" title="This year’s pick" />
            <div className="mt-12 lg:mt-14">
              <Spotlight film={spotlight} onSelect={onSelectFilm} />
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
