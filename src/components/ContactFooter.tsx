import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react'
import { Check, Copy } from 'lucide-react'
import { profile } from '@/data/portfolio'

type ContactFooterProps = {
  shortcut: string
  copiedEmail: string | null
  onCopyEmail: (address?: string) => void
}

const EASE = [0.22, 1, 0.36, 1] as const

const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'shortGeneric',
})

/** Waterloo time, ticking. It only ticks while the footer is on screen: no work for a clock nobody can see. */
function WaterlooClock() {
  const ref = useRef<HTMLParagraphElement>(null)
  const visible = useInView(ref)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    if (!visible) return
    setNow(new Date())
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [visible])

  const parts = clock.formatToParts(now)
  const zone = parts.find(part => part.type === 'timeZoneName')?.value ?? 'ET'
  const time = parts
    .filter(part => part.type !== 'timeZoneName')
    .map(part => part.value)
    .join('')
    .trim()

  return (
    <p ref={ref} className="inline-flex items-center gap-2.5 text-muted">
      <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
      <time className="font-mono text-[13px] tabular-nums text-ink" dateTime={time}>
        {time}
      </time>
      <span className="font-mono text-[13px]">{zone}</span>
      <span className="sr-only">, Waterloo local time</span>
    </p>
  )
}

/**
 * The address leans toward the cursor, as if magnetised, and settles back when it leaves. The
 * pull begins before the pointer reaches the text (the padded capture area), so it feels
 * attracted rather than hit. Mouse and pen only; skipped under reduced motion.
 */
function MagneticLink({ href, children }: { href: string; children: ReactNode }) {
  const reduced = useReducedMotion()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const springX = useSpring(x, { stiffness: 200, damping: 17, mass: 0.45 })
  const springY = useSpring(y, { stiffness: 200, damping: 17, mass: 0.45 })

  function pull(event: PointerEvent<HTMLSpanElement>) {
    if (reduced || event.pointerType === 'touch') return
    const bounds = event.currentTarget.getBoundingClientRect()
    const dx = event.clientX - (bounds.left + bounds.width / 2)
    const dy = event.clientY - (bounds.top + bounds.height / 2)
    x.set(Math.max(-16, Math.min(16, dx * 0.1)))
    y.set(Math.max(-8, Math.min(8, dy * 0.22)))
  }

  function release() {
    x.set(0)
    y.set(0)
  }

  return (
    <span
      onPointerMove={pull}
      onPointerLeave={release}
      className="-mx-6 -my-4 inline-block max-w-[calc(100%+3rem)] px-6 py-4"
    >
      <motion.a
        href={href}
        data-cursor="OPEN"
        style={{ x: springX, y: springY }}
        className="link-rule inline-block min-w-0 break-all font-serif text-[clamp(2rem,0.9rem+4.8vw,4.75rem)] leading-[1.05] tracking-[-0.025em] text-ink transition-colors duration-300 hover:text-accent-fg"
      >
        {children}
      </motion.a>
    </span>
  )
}

function CopyButton({ address, label, copied, onCopy }: {
  address: string
  label: string
  copied: boolean
  onCopy: (address: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onCopy(address)}
      data-cursor="COPY"
      className="btn btn-outline h-10 min-w-[7.75rem] px-4 text-[13px]"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={copied ? 'copied' : 'idle'}
          initial={{ y: 8, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -8, opacity: 0, transition: { duration: 0.1 } }}
          transition={{ duration: 0.22, ease: EASE }}
          className="inline-flex items-center gap-2"
        >
          {copied
            ? <Check size={14} strokeWidth={2.25} aria-hidden="true" />
            : <Copy size={14} strokeWidth={1.75} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </motion.span>
      </AnimatePresence>
      <span className="sr-only"> {label} address</span>
    </button>
  )
}

export function ContactFooter({ shortcut, copiedEmail, onCopyEmail }: ContactFooterProps) {
  return (
    <footer id="contact" tabIndex={-1} aria-labelledby="contact-title" className="panel-dark border-t border-hairline bg-[#141210]">
      <div className="mx-auto max-w-[84rem] px-5 pt-24 pb-8 sm:px-8 lg:px-12 lg:pt-36">
        <h2 id="contact-title" className="text-balance font-serif text-display tracking-[-0.03em] text-ink">
          Get in touch
        </h2>
        <p className="mt-6 max-w-[40ch] text-balance text-lg leading-relaxed text-muted">
          Open to Winter 2027 <span className="whitespace-nowrap">co-op</span> roles in software, firmware and hardware.
        </p>

        {/* A ledger: what it is, where to write, one click to copy */}
        <div className="mt-16 border-t border-ink lg:mt-24">
          <div className="grid items-center gap-x-10 gap-y-5 border-b border-hairline py-9 lg:grid-cols-12 lg:py-12">
            <p className="text-[13px] text-muted lg:col-span-3">University · Co-op</p>
            <div className="min-w-0 lg:col-span-7">
              <MagneticLink href={`mailto:${profile.email}`}>{profile.email}</MagneticLink>
            </div>
            <div className="lg:col-span-2 lg:justify-self-end">
              <CopyButton
                address={profile.email}
                label="university email"
                copied={copiedEmail === profile.email}
                onCopy={onCopyEmail}
              />
            </div>
          </div>

          <div className="grid items-center gap-x-10 gap-y-4 border-b border-hairline py-7 lg:grid-cols-12 lg:py-9">
            <p className="text-[13px] text-muted lg:col-span-3">Work</p>
            <div className="min-w-0 lg:col-span-7">
              <a
                href={`mailto:${profile.workEmail}`}
                data-cursor="OPEN"
                className="link-rule break-all font-serif text-[clamp(1.5rem,1rem+2.2vw,2.5rem)] leading-tight tracking-[-0.02em] text-ink transition-colors duration-300 hover:text-accent-fg"
              >
                {profile.workEmail}
              </a>
            </div>
            <div className="lg:col-span-2 lg:justify-self-end">
              <CopyButton
                address={profile.workEmail}
                label="work email"
                copied={copiedEmail === profile.workEmail}
                onCopy={onCopyEmail}
              />
            </div>
          </div>
        </div>

        <nav aria-label="Profiles and résumé" className="mt-10">
          <ul role="list" className="flex flex-wrap items-center gap-x-9 gap-y-3 text-[15px] font-medium text-ink">
            <li>
              <a href={profile.githubUrl} target="_blank" rel="noopener noreferrer" data-cursor="OPEN" className="link-rule">
                GitHub<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
            <li>
              <a href={profile.linkedinUrl} target="_blank" rel="noopener noreferrer" data-cursor="OPEN" className="link-rule">
                LinkedIn<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
            <li>
              <a href={profile.resumePdf} target="_blank" rel="noopener noreferrer" data-cursor="VIEW" className="link-rule">
                Résumé PDF<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </nav>

        <div className="mt-20 grid gap-4 border-t border-hairline pt-6 text-[13px] text-muted sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-6 lg:mt-28">
          <p>
            © {new Date().getFullYear()} William Li, Waterloo, Ontario
          </p>
          <WaterlooClock />
          <p className="sm:justify-self-end">
            Press <kbd className="keycap">{shortcut}</kbd> to navigate
          </p>
        </div>
      </div>
    </footer>
  )
}
