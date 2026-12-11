import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import type { Film } from '@/types/portfolio'

type FilmModalProps = {
  film: Film
  /** Every film in the Theatre, in running order: the ticket flips through them. */
  films: Film[]
  closing?: boolean
  onClose: () => void
  onSelectFilm: (film: Film) => void
}

const EASE = [0.22, 1, 0.36, 1] as const
const PRESS = { type: 'spring', stiffness: 640, damping: 32 } as const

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

function StepButton({ film, direction, onClick }: {
  film: Film
  direction: 'previous' | 'next'
  onClick: () => void
}) {
  const next = direction === 'next'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-keyshortcuts={next ? 'ArrowRight' : 'ArrowLeft'}
      className={`group/step flex min-w-0 items-center gap-3 px-5 py-3.5 transition-colors duration-200 hover:bg-white/[0.035] sm:px-7 ${
        next ? 'flex-row-reverse text-right' : 'text-left'
      }`}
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

export function FilmModal({ film, films, closing = false, onClose, onSelectFilm }: FilmModalProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [direction, setDirection] = useState(1)

  const index = Math.max(0, films.findIndex(candidate => candidate.id === film.id))
  const previous = films[(index - 1 + films.length) % films.length]
  const next = films[(index + 1) % films.length]
  const canFlip = films.length > 1
  const reel = String(index + 1).padStart(2, '0')
  const quote = stripQuotes(film.pullQuote)
  const notes = paragraphs(film.thoughts)
  const runtime = asDuration(film.runtime)

  // A new film starts at the top of its notes.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [film.id])

  function flip(step: 1 | -1) {
    if (closing || !canFlip) return
    setDirection(step)
    onSelectFilm(step === 1 ? next : previous)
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
              <p className="mt-3 font-mono text-[12px] leading-relaxed text-muted">
                {film.director}, {film.year}
                {runtime && <>, <span className="whitespace-nowrap">{runtime}</span></>}
              </p>
            </div>

            <div className="col-span-2 min-w-0 md:col-span-1 md:col-start-2">
              <blockquote className="font-serif text-[clamp(1.625rem,1.15rem+1.5vw,2.375rem)] leading-[1.16] tracking-[-0.01em] text-ink italic md:mt-2">
                <span aria-hidden="true" className="text-brass">“</span>
                {quote}
                <span aria-hidden="true" className="text-brass">”</span>
              </blockquote>

              <div className="mt-8 max-w-[60ch] space-y-4 text-pretty text-[15.5px] leading-[1.78] text-ink/85">
                {notes.map(paragraph => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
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
        <nav aria-label="Browse films" className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] border-t border-hairline">
          <StepButton film={previous} direction="previous" onClick={() => flip(-1)} />
          <p aria-hidden="true" className="grid place-items-center px-2 font-mono text-[11px] tabular-nums text-muted sm:px-4">
            {index + 1} / {films.length}
          </p>
          <StepButton film={next} direction="next" onClick={() => flip(1)} />
        </nav>
      )}

      {/* Announces the new film after a flip; silent on first open (the dialog is already labelled). */}
      <p role="status" className="sr-only">
        Now showing {film.title}, film {index + 1} of {films.length}.
      </p>
    </div>
  )
}
