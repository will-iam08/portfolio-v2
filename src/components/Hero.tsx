import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check } from 'lucide-react'
import { profile } from '@/data/portfolio'

type HeroProps = {
  copied: boolean
  onCopyEmail: () => void
  /** Scrolls on into the manifesto that follows. */
  onScrollDown: () => void
}

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * The display face is the whole opening. Revealing the title before it has loaded would show a
 * fallback serif for a beat and then snap, so the reveal waits for the font (or gives up after a
 * moment, so a blocked font request never leaves the page empty).
 */
function useDisplayFontReady(timeoutMs = 1500) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let cancelled = false
    const done = () => {
      if (!cancelled) setReady(true)
    }
    const timer = window.setTimeout(done, timeoutMs)
    if (document.fonts?.load) {
      Promise.all([
        document.fonts.load('400 1em "Instrument Serif"'),
        document.fonts.load('italic 400 1em "Instrument Serif"'),
      ]).then(done, done)
    } else {
      done()
    }
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [timeoutMs])
  return ready
}

/**
 * One line of the title, revealed by rising out of its own mask. Whole lines rather than single
 * letters: splitting the name into letters would break kerning ("Wi") at this size. The padding
 * and matching negative margin give ascenders room to clear the mask without moving the lines.
 */
function TitleLine({ children, ready, delay, className = '' }: {
  children: ReactNode
  ready: boolean
  delay: number
  className?: string
}) {
  return (
    <span className={`-my-[0.1em] block overflow-hidden py-[0.1em] ${className}`}>
      <motion.span
        className="block"
        initial={{ y: '120%' }}
        animate={{ y: ready ? '0%' : '120%' }}
        transition={{ duration: 1.15, ease: EASE, delay }}
      >
        {children}
      </motion.span>
    </span>
  )
}

export function Hero({ copied, onCopyEmail, onScrollDown }: HeroProps) {
  const ready = useDisplayFontReady()
  // Everything after the name settles in behind it. Opacity plus a short rise, once.
  const after = (delay: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: ready ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 0.9, ease: EASE, delay },
  })
  const [first, ...rest] = profile.name.split(' ')

  return (
    <section
      id="top"
      tabIndex={-1}
      aria-labelledby="hero-title"
      className="relative flex min-h-[92dvh] flex-col"
    >
      <div className="mx-auto flex w-full max-w-[84rem] flex-1 flex-col px-5 pt-3 pb-0 sm:px-8 lg:px-12">
        {/* On a phone the status drops to its own line, so no separator is ever left dangling. */}
        <motion.ul
          role="list"
          {...after(0.05)}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted"
        >
          <li className="whitespace-nowrap after:ml-3 after:inline-block after:size-[3px] after:rounded-full after:bg-current after:align-middle after:opacity-50 after:content-['']">
            {profile.location}
          </li>
          <li className="whitespace-nowrap sm:after:ml-3 sm:after:inline-block sm:after:size-[3px] sm:after:rounded-full sm:after:bg-current sm:after:align-middle sm:after:opacity-50 sm:after:content-['']">
            Class of 2031
          </li>
          <li className="inline-flex basis-full items-center gap-2 whitespace-nowrap text-ink sm:basis-auto">
            <span className="relative flex size-1.5 shrink-0" aria-hidden="true">
              <span className="status-ping absolute inset-0 rounded-full bg-accent" />
              <span className="relative size-1.5 rounded-full bg-accent" />
            </span>
            Winter 2027 Co-op
          </li>
        </motion.ul>

        <div className="flex flex-1 flex-col justify-center py-16 lg:py-20">
          {/* A title card. The name stacks on the left, the second line hanging from the right edge of
              the first; on a wide screen the credits (role and links) sit at the lower right, level
              with the name's baseline, so the page is read as a diagonal rather than a column. */}
          <div className="grid gap-y-9 lg:grid-cols-12 lg:items-end lg:gap-x-10 lg:gap-y-0">
            <h1 id="hero-title" className="w-fit font-serif text-mega tracking-[-0.03em] text-ink lg:col-span-7">
              <span className="sr-only">{profile.name}</span>
              <span aria-hidden="true" className="block">
                <TitleLine ready={ready} delay={0.08}>{first}</TitleLine>
                {rest.length > 0 && (
                  <TitleLine ready={ready} delay={0.2} className="text-right">{rest.join(' ')}</TitleLine>
                )}
              </span>
            </h1>

            <div className="lg:col-span-5 lg:col-start-8 lg:pb-5">
              <motion.p
                {...after(0.55)}
                className="max-w-[24ch] text-balance font-serif text-[clamp(1.5rem,1.05rem+1.5vw,2.25rem)] leading-[1.12] tracking-[-0.01em] text-muted italic"
              >
                {profile.shortRole}
              </motion.p>

              <motion.ul
                role="list"
                {...after(0.68)}
                className="mt-9 flex flex-wrap items-center gap-x-9 gap-y-3 text-[15px] font-medium text-ink"
              >
                <li>
                  <a href={profile.resumePdf} target="_blank" rel="noopener noreferrer" data-cursor="VIEW" className="link-rule">
                    Résumé PDF
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
                <li>
                  <a href={profile.githubUrl} target="_blank" rel="noopener noreferrer" data-cursor="OPEN" className="link-rule">
                    GitHub
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
                <li>
                  <a href={profile.linkedinUrl} target="_blank" rel="noopener noreferrer" data-cursor="OPEN" className="link-rule">
                    LinkedIn
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
                <li>
                  <button type="button" onClick={onCopyEmail} data-cursor="COPY" className="link-rule inline-flex min-w-[6.5rem] items-center">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={copied ? 'copied' : 'idle'}
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -8, opacity: 0, transition: { duration: 0.1 } }}
                        transition={{ duration: 0.22, ease: EASE }}
                        className="inline-flex items-center gap-1.5"
                      >
                        {copied && <Check size={14} strokeWidth={2.25} className="text-accent-fg" aria-hidden="true" />}
                        {copied ? 'Copied' : 'Copy email'}
                      </motion.span>
                    </AnimatePresence>
                  </button>
                </li>
              </motion.ul>
            </div>
          </div>
        </div>

        {/* A hairline tick falls three times toward the manifesto, then rests. */}
        <motion.div {...after(0.95)} className="flex justify-end">
          <button
            type="button"
            onClick={onScrollDown}
            className="group flex flex-col items-end gap-3 text-[13px] text-muted transition-colors duration-200 hover:text-ink"
          >
            Scroll to read
            <span aria-hidden="true" className="relative block h-14 w-px overflow-hidden bg-hairline">
              <span className="hero-tick absolute top-0 left-0 block h-5 w-px bg-ink" />
            </span>
          </button>
        </motion.div>
      </div>
    </section>
  )
}
