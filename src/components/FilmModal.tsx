import { Fragment, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Copy, X } from 'lucide-react'
import type { Film, SoundCue } from '@/types/portfolio'

/** A copy handler may be synchronous, or resolve `false` when the browser refused the write. */
type CopyResult = void | boolean | Promise<void | boolean>

type FilmModalProps = {
  film: Film
  /** Every film in the Theatre, in running order: the ticket flips through them. */
  films: Film[]
  closing?: boolean
  onClose: () => void
  onSelectFilm: (film: Film) => void
  /** Tactile cues; the page decides whether anything is audible. */
  onSound?: (cue: SoundCue) => void
  /** Copies `text` and announces `label`. The page owns the clipboard and the toast. */
  onCopyQuote?: (text: string, label: string) => CopyResult
}

const EASE = [0.22, 1, 0.36, 1] as const
const PRESS = { type: 'spring', stiffness: 640, damping: 32 } as const
// Critically damped: the active frame lands without a wobble.
const INDICATOR = { type: 'spring', stiffness: 520, damping: 44, mass: 0.8 } as const

// Flipping to another film: the old one slips out against the direction of travel, the new one
// arrives with it. Short, so a visitor can page quickly.
const swap: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 28 }),
  center: { opacity: 1, x: 0, transition: { duration: 0.38, ease: EASE } },
  exit: (direction: number) => ({ opacity: 0, x: direction * -20, transition: { duration: 0.15, ease: EASE } }),
}

/** Pull quotes arrive with or without their own quote marks; the page supplies the marks. */
const stripQuotes = (text: string) => text.trim().replace(/^[“”"']+|[“”"']+$/g, '')
const paragraphs = (text: string) => text.split(/\n{2,}/).map(part => part.trim()).filter(Boolean)
/** A runtime reads as a duration ("127 min"); a placeholder such as "2026 Release" is left off. */
const asDuration = (runtime: string) => (/^\d+\s*(min|h)/i.test(runtime.trim()) ? runtime.trim() : '')

function StepButton({ film, direction, onClick, className = '' }: {
  film: Film
  direction: 'previous' | 'next'
  onClick: () => void
  className?: string
}) {
  const next = direction === 'next'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-keyshortcuts={next ? 'ArrowRight' : 'ArrowLeft'}
      className={`group/step flex min-w-0 items-center gap-3 px-5 py-3.5 transition-colors duration-200 hover:bg-white/[0.035] sm:px-7 ${
        next ? 'flex-row-reverse text-right' : 'text-left'
      } ${className}`}
    >
      {next
        ? <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-300 ease-out group-hover/step:translate-x-1" />
        : <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-300 ease-out group-hover/step:-translate-x-1" />}
      <span className="min-w-0">
        <span className="block font-mono text-[10.5px] text-muted">{next ? 'Next' : 'Previous'}</span>
        <span className="block truncate font-serif text-[1.3rem] leading-tight text-ink">{film.title}</span>
      </span>
    </button>
  )
}

/**
 * Five frames of film between two rows of sprocket holes, one per reel. A frame is labelled by its
 * rank (01, 02, 03, 03, 2026: the tie is two frames), names its film in a tooltip, and the lit
 * frame is one shared element that glides from frame to frame.
 */
function ReelStrip({ films, index, onJump, className = '' }: {
  films: Film[]
  index: number
  onJump: (position: number) => void
  className?: string
}) {
  return (
    <div role="group" aria-label="Jump to a reel" className={`reel justify-center ${className}`}>
      {films.map((candidate, position) => {
        const active = position === index
        return (
          <button
            key={candidate.id}
            type="button"
            aria-current={active ? 'true' : undefined}
            aria-label={`Reel ${position + 1} of ${films.length}: ${candidate.title}`}
            onClick={() => onJump(position)}
            className="reel-frame"
          >
            {active && (
              <motion.span
                layoutId="reel-lit"
                transition={INDICATOR}
                aria-hidden="true"
                className="absolute inset-0 rounded-[3px] bg-[rgb(212_163_89/0.12)] shadow-[inset_0_0_0_1px_var(--brass)]"
              />
            )}
            <span aria-hidden="true" className="relative">{candidate.rank}</span>
            <span aria-hidden="true" className="tip">{candidate.title}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Director, year, runtime and format, set as one measured line with hairline dividers. */
function Facts({ film, runtime }: { film: Film; runtime: string }) {
  const facts = [film.director, String(film.year), runtime, film.format ?? ''].filter(Boolean)
  return (
    // A phone has a narrow column beside the poster: the facts stack as a spec sheet there, with no
    // separators to strand at the end of a wrapped line. From sm up they run as one divided row.
    <p className="mt-3 flex flex-col items-start gap-y-0.5 font-mono text-[12px] leading-relaxed text-muted sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-1">
      {facts.map((fact, position) => (
        <Fragment key={`${position}-${fact}`}>
          {position > 0 && <span aria-hidden="true" className="hidden h-3 w-px bg-current opacity-30 sm:block" />}
          <span className={position === 0 ? undefined : 'whitespace-nowrap'}>{fact}</span>
          {position < facts.length - 1 && <span className="sr-only">, </span>}
        </Fragment>
      ))}
    </p>
  )
}

/**
 * Copies the pull quote with its attribution. The button flips to a check when the page confirms
 * the copy and settles back on its own. A refused write (the page resolves `false`) never shows
 * the check. Being inside the keyed film body, it starts fresh with every film.
 */
function CopyQuoteButton({ film, quote, speaker, onCopy }: {
  film: Film
  quote: string
  speaker?: string
  onCopy: (text: string, label: string) => CopyResult
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy() {
    const attribution = speaker ? `${speaker}, ${film.title} (${film.year})` : `William Li on ${film.title} (${film.year})`
    const result = await onCopy(`“${quote}” — ${attribution}`, 'Copied film quote')
    if (result === false) return
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1900)
  }

  return (
    <>
      <motion.button
        type="button"
        onClick={copy}
        whileTap={{ scale: 0.96 }}
        transition={PRESS}
        data-cursor="COPY"
        data-copied={copied}
        className="mt-5 inline-flex h-9 min-w-[8.5rem] items-center justify-center rounded-full px-3.5 font-mono text-[11.5px] text-muted shadow-[inset_0_0_0_1px_rgb(241_237_230/0.2)] transition-[color,box-shadow] duration-200 hover:text-ink hover:shadow-[inset_0_0_0_1px_rgb(241_237_230/0.42)] data-[copied=true]:text-brass data-[copied=true]:shadow-[inset_0_0_0_1px_var(--brass)]"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={copied ? 'copied' : 'idle'}
            initial={{ y: 7, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -7, opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.2, ease: EASE }}
            className="inline-flex items-center gap-2"
          >
            {copied
              ? <Check size={13} strokeWidth={2.25} aria-hidden="true" />
              : <Copy size={13} strokeWidth={1.75} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy quote'}
          </motion.span>
        </AnimatePresence>
        <span className="sr-only"> from {film.title}</span>
      </motion.button>
      {/* The page behind a dialog is inert, so the page-level toast cannot be heard from here. */}
      <span role="status" className="sr-only">{copied ? `Quote from ${film.title} copied.` : ''}</span>
    </>
  )
}

export function FilmModal({ film, films, closing = false, onClose, onSelectFilm, onSound, onCopyQuote }: FilmModalProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [direction, setDirection] = useState(1)

  const index = Math.max(0, films.findIndex(candidate => candidate.id === film.id))
  const previous = films[(index - 1 + films.length) % films.length]
  const next = films[(index + 1) % films.length]
  const canFlip = films.length > 1
  const reel = String(index + 1).padStart(2, '0')
  const quote = stripQuotes(film.famousQuote?.line ?? film.pullQuote)
  const quoteSpeaker = film.famousQuote?.speaker
  const notes = paragraphs(film.thoughts)
  const runtime = asDuration(film.runtime)

  // A new film starts at the top of its notes.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [film.id])

  function show(position: number, step: 1 | -1) {
    if (closing) return
    setDirection(step)
    onSound?.('shutter')
    onSelectFilm(films[position])
  }

  function flip(step: 1 | -1) {
    if (canFlip) show((index + step + films.length) % films.length, step)
  }

  // A jump keeps the sense of direction: later reels arrive from the right, earlier ones from the left.
  function jumpTo(position: number) {
    if (position !== index) show(position, position > index ? 1 : -1)
  }

  return (
    <div
      className="flex max-h-[calc(100dvh-1.5rem)] flex-col"
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
        if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          flip(-1)
        } else if (event.key === 'ArrowRight') {
          event.preventDefault()
          flip(1)
        }
      }}
    >
      {/* The stub. Its height is the ticket's --stub-h (3.5rem): the notches are punched at its foot. */}
      <div className="relative flex h-14 shrink-0 items-center gap-3 px-5 sm:px-7">
        <p className="min-w-0 truncate font-mono text-[11px] tracking-[0.16em] text-brass uppercase">
          Screening Notes · Reel {reel}
        </p>
        <span className="ml-auto hidden shrink-0 rounded-full border border-brass/55 px-3 py-1 font-mono text-[10.5px] tracking-[0.14em] text-brass uppercase sm:inline-block">
          {film.badge}
        </span>
        <motion.button
          data-initial-focus
          type="button"
          onClick={() => { if (!closing) onClose() }}
          whileTap={{ scale: 0.94 }}
          transition={PRESS}
          aria-label="Close screening notes"
          aria-keyshortcuts="Escape"
          className="nav-btn ml-auto shrink-0 gap-2 px-3.5 sm:ml-0"
        >
          Close
          <X size={15} strokeWidth={1.75} aria-hidden="true" />
        </motion.button>
        {/* Perforation */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 bottom-0 h-px bg-[repeating-linear-gradient(90deg,rgb(241_237_230/0.3)_0_5px,transparent_5px_10px)]"
        />
      </div>

      <div
        ref={scrollRef}
        role="region"
        aria-label="Film notes"
        tabIndex={0}
        data-lenis-prevent
        className="scrollbar-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-offset-[-3px]"
      >
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={film.id}
            custom={direction}
            variants={swap}
            initial="enter"
            animate="center"
            exit="exit"
            className="grid grid-cols-[7.75rem_minmax(0,1fr)] gap-x-5 gap-y-7 p-5 sm:p-7 md:grid-cols-[17.5rem_minmax(0,1fr)] md:gap-x-10 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-x-12 lg:p-9"
          >
            {/* The poster stays in view while the notes scroll past it. */}
            <div className="row-start-1 md:sticky md:top-6 md:row-span-2 md:self-start">
              <div className="relative aspect-[2/3] overflow-hidden rounded-[3px] bg-[#1a1815] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1),0_30px_50px_-30px_rgb(0_0_0/0.9)]">
                <img
                  src={film.poster}
                  alt={`${film.title} (${film.year}) theatrical poster`}
                  width={900}
                  height={1350}
                  decoding="async"
                  className="absolute inset-0 size-full object-cover"
                />
                <span className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]" />
              </div>
            </div>

            <div className="col-start-2 row-start-1 min-w-0 self-end md:self-start">
              <span className="mb-3 inline-block rounded-full border border-brass/55 px-3 py-1 font-mono text-[10.5px] tracking-[0.14em] text-brass uppercase sm:hidden">
                {film.badge}
              </span>
              <h2
                id="film-modal-title"
                className="text-balance font-serif text-[clamp(2.25rem,1.5rem+3.6vw,4.75rem)] leading-[0.95] tracking-[-0.03em] text-ink"
              >
                {film.title}
              </h2>
              <Facts film={film} runtime={runtime} />
            </div>

            <div className="col-span-2 min-w-0 md:col-span-1 md:col-start-2">
              <figure className="m-0">
                <blockquote className="font-serif text-[clamp(1.625rem,1.15rem+1.5vw,2.375rem)] leading-[1.16] tracking-[-0.01em] text-ink italic md:mt-2">
                  <span aria-hidden="true" className="text-brass">“</span>
                  {quote}
                  <span aria-hidden="true" className="text-brass">”</span>
                </blockquote>
                {quoteSpeaker && (
                  <figcaption className="mt-3 font-mono text-[11px] tracking-[0.14em] text-brass/90 uppercase">
                    — {quoteSpeaker}
                  </figcaption>
                )}
              </figure>

              {onCopyQuote && <CopyQuoteButton film={film} quote={quote} speaker={quoteSpeaker} onCopy={onCopyQuote} />}

              <div className="mt-8 border-t border-hairline/70 pt-6">
                <p className="font-mono text-[10.5px] tracking-[0.18em] text-brass uppercase">My notes</p>
                <div className="mt-3.5 max-w-[60ch] space-y-4 text-pretty text-[15.5px] leading-[1.78] text-ink/85">
                  {notes.map(paragraph => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </div>

              {film.tags.length > 0 && (
                <ul role="list" aria-label="Themes" className="mt-8 flex flex-wrap gap-2">
                  {film.tags.map(tag => (
                    <li
                      key={tag}
                      className="rounded-full px-3 py-1 text-[12.5px] text-muted shadow-[inset_0_0_0_1px_rgb(241_237_230/0.18)]"
                    >
                      {tag}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {canFlip && (
        <nav
          aria-label="Browse films"
          className="grid shrink-0 grid-cols-2 border-t border-hairline sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
        >
          <StepButton
            film={previous}
            direction="previous"
            onClick={() => flip(-1)}
            className="col-start-1 row-start-2 sm:row-start-1"
          />
          <ReelStrip
            films={films}
            index={index}
            onJump={jumpTo}
            className="col-span-2 row-start-1 border-b border-hairline sm:col-span-1 sm:col-start-2 sm:border-b-0"
          />
          <StepButton
            film={next}
            direction="next"
            onClick={() => flip(1)}
            className="col-start-2 row-start-2 sm:col-start-3 sm:row-start-1"
          />
        </nav>
      )}

      {/* Announces the new film after a flip; silent on first open (the dialog is already labelled). */}
      <p role="status" className="sr-only">
        Now showing {film.title}, film {index + 1} of {films.length}.
      </p>
    </div>
  )
}
