import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react'
import { ArrowUpRight, Check, ChevronDown, Copy, PenLine } from 'lucide-react'
import { profile } from '@/data/portfolio'

/** A copy handler may be synchronous, or resolve `false` when the browser refused the write. */
type CopyResult = void | boolean | Promise<void | boolean>

type ContactFooterProps = {
  shortcut: string
  copiedEmail: string | null
  onCopyEmail: (address?: string) => void
  /** Copies `text` and announces `message`. The page owns the clipboard and the toast. */
  onCopyText?: (text: string, message: string) => CopyResult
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

/* ---------------------------------------------------------------------------
   The quick note: a draft built from a topic, an address and one optional line. Nothing here is
   sent anywhere. It either opens in the visitor's own mail app or goes to their clipboard.
   --------------------------------------------------------------------------- */

type TopicId = 'coop' | 'embedded' | 'fullstack' | 'hello'
type Recipient = 'school' | 'work'

type Topic = {
  id: TopicId
  label: string
  subject: string
  /** What the note is about, in the writer's voice. */
  opening: string
  /** The ask, last before the sign-off. Empty for a plain hello. */
  closing: string
}

const TOPICS: Topic[] = [
  {
    id: 'coop',
    label: 'Winter 2027 Co-op',
    subject: 'Winter 2027 co-op: let’s talk',
    opening: 'I found your portfolio and I’d like to talk about a Winter 2027 co-op role.',
    closing: 'Would you be free for a short call in the next couple of weeks?',
  },
  {
    id: 'embedded',
    label: 'Embedded / Firmware',
    subject: 'Embedded / firmware role: your ESP32 work',
    opening: 'Your ESP32 firmware work caught my eye, and I’d like to talk about an embedded or firmware role.',
    closing: 'Could we set up a short call?',
  },
  {
    id: 'fullstack',
    label: 'Full-Stack Role',
    subject: 'Full-stack role: your offline-first web apps',
    opening: 'Your offline-first web apps caught my eye, and I’d like to talk about a full-stack role.',
    closing: 'Could we set up a short call?',
  },
  {
    id: 'hello',
    label: 'Just saying hi',
    subject: 'Hello from your portfolio',
    opening: 'I came across your portfolio and wanted to say hello.',
    closing: '',
  },
]

const RECIPIENTS: { id: Recipient; address: string; role: string }[] = [
  { id: 'school', address: profile.email, role: 'Co-op / School' },
  { id: 'work', address: profile.workEmail, role: 'Work' },
]

function draftFor(topic: Topic, line: string) {
  const own = line.trim().replace(/\s+/g, ' ')
  const paragraphs = ['Hi William,', topic.opening, own, topic.closing].filter(Boolean)
  return `${paragraphs.join('\n\n')}\n\nThanks,`
}

/** Mail clients want CRLF line breaks in a mailto body, and every character of it percent-encoded. */
function mailtoFor(to: string, subject: string, body: string) {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`
}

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
      <span className="size-1.5 shrink-0 rounded-full bg-sage" aria-hidden="true" />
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

/** A label that swaps to a check, with the same small turn used across the site's copy buttons. */
function CopyLabel({ copied, idle, done }: { copied: boolean; idle: string; done: string }) {
  return (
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
        {copied ? done : idle}
      </motion.span>
    </AnimatePresence>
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
      <CopyLabel copied={copied} idle="Copy" done="Copied" />
      <span className="sr-only"> {label} address</span>
    </button>
  )
}

/** One choice out of a few, as a row of pills. Arrow keys move the choice, like any radio group. */
function ChoiceGroup<T extends string>({ labelId, value, options, onChange }: {
  /** The id of the visible text that names the group. */
  labelId: string
  value: T
  options: { id: T; node: ReactNode }[]
  onChange: (id: T) => void
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key as string]
    if (!step) return
    event.preventDefault()
    const target = (index + step + options.length) % options.length
    onChange(options[target].id)
    buttons.current[target]?.focus()
  }

  return (
    <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
      {options.map((option, index) => (
        <button
          key={option.id}
          ref={node => { buttons.current[index] = node }}
          type="button"
          role="radio"
          aria-checked={value === option.id}
          tabIndex={value === option.id ? 0 : -1}
          onClick={() => onChange(option.id)}
          onKeyDown={event => move(event, index)}
          className="choice"
        >
          {option.node}
        </button>
      ))}
    </div>
  )
}

/**
 * "Draft a quick note": a topic, an address, one optional line, and the draft shown as it will be
 * written. Open it in Mail, or copy it. It folds in and out, and nothing leaves the page.
 */
function QuickNote({ onCopyText }: { onCopyText?: (text: string, message: string) => CopyResult }) {
  const [open, setOpen] = useState(false)
  const [topicId, setTopicId] = useState<TopicId>('coop')
  const [recipientId, setRecipientId] = useState<Recipient>('school')
  const [line, setLine] = useState('')
  const [copied, setCopied] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const mail = useRef<HTMLAnchorElement>(null)
  const timer = useRef<number | undefined>(undefined)
  // Set when the panel is opening: once it has unfolded, bring it fully into view.
  const reveal = useRef(false)
  const reduced = useReducedMotion()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const topic = TOPICS.find(candidate => candidate.id === topicId) ?? TOPICS[0]
  const recipient = RECIPIENTS.find(candidate => candidate.id === recipientId) ?? RECIPIENTS[0]
  const draft = useMemo(() => draftFor(topic, line), [topic, line])
  const href = mailtoFor(recipient.address, topic.subject, draft)

  const settle = useCallback(() => {
    const element = panel.current
    if (!reveal.current || !element || element.offsetHeight < 80) return
    reveal.current = false
    element.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }, [reduced])

  function flip() {
    reveal.current = !open
    setOpen(!open)
  }

  async function copy() {
    if (!onCopyText) return
    const result = await onCopyText(`To: ${recipient.address}\nSubject: ${topic.subject}\n\n${draft}`, 'Copied message draft')
    if (result === false) return
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1900)
  }

  return (
    <div
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          setOpen(false)
          toggle.current?.focus()
        }
      }}
    >
      <div className="grid items-center gap-x-10 gap-y-4 lg:grid-cols-12">
        <p className="text-[13px] text-muted lg:col-span-3">Quick note</p>
        <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-3 lg:col-span-9">
          <button
            ref={toggle}
            type="button"
            aria-expanded={open}
            aria-controls="quick-note"
            data-cursor="NOTE"
            onClick={flip}
            className="btn btn-outline"
          >
            <PenLine size={15} strokeWidth={1.75} aria-hidden="true" />
            Draft a quick note
            <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.3, ease: EASE }} className="inline-flex">
              <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" />
            </motion.span>
          </button>
          <p className="max-w-[44ch] text-[13.5px] leading-snug text-muted">
            Pick a topic and see the draft. It opens in your own mail app; nothing is sent from here.
          </p>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="note"
            ref={panel}
            id="quick-note"
            role="group"
            aria-label="Quick note"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ height: { duration: 0.5, ease: EASE }, opacity: { duration: 0.3, ease: EASE } }}
            onAnimationComplete={settle}
            // Room on every side for focus rings, which the clip needed for the fold would shave off.
            className="-mx-3 scroll-mb-8 overflow-hidden p-3"
          >
            <div className="grid gap-x-10 gap-y-9 pt-6 lg:grid-cols-12">
              <div className="min-w-0 space-y-9 lg:col-span-9 lg:col-start-4">
                <div>
                  <p id="note-topic" className="text-[13px] text-muted">Topic</p>
                  <div className="mt-3">
                    <ChoiceGroup
                      labelId="note-topic"
                      value={topicId}
                      onChange={setTopicId}
                      options={TOPICS.map(item => ({ id: item.id, node: item.label }))}
                    />
                  </div>
                </div>

                <div>
                  <p id="note-recipient" className="text-[13px] text-muted">Send to</p>
                  <div className="mt-3">
                    <ChoiceGroup
                      labelId="note-recipient"
                      value={recipientId}
                      onChange={setRecipientId}
                      options={RECIPIENTS.map(item => ({
                        id: item.id,
                        node: (
                          <>
                            <span className="font-mono text-[12.5px]">{item.address}</span>
                            <span className="ml-2.5 text-[12px] opacity-70">{item.role}</span>
                          </>
                        ),
                      }))}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="note-line" className="text-[13px] text-muted">
                    Team, or one line to add (optional)
                  </label>
                  <input
                    id="note-line"
                    name="note"
                    type="text"
                    autoComplete="off"
                    maxLength={140}
                    value={line}
                    onChange={event => setLine(event.target.value)}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                        event.preventDefault()
                        mail.current?.click()
                      }
                    }}
                    placeholder="Platform team at Acme"
                    className="mt-1 block w-full border-0 border-b border-hairline bg-transparent px-0 py-2.5 font-serif text-[1.5rem] leading-tight text-ink transition-[border-color,box-shadow] duration-200 placeholder:text-muted/55 focus-visible:border-accent-fg focus-visible:shadow-[0_1px_0_0_var(--accent-fg)] focus-visible:outline-none"
                  />
                </div>

                <div className="border-t border-hairline pt-5">
                  <dl className="grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-[4.5rem_minmax(0,1fr)]">
                    <dt className="text-muted">To</dt>
                    <dd className="break-all font-mono text-[12.5px] text-ink">{recipient.address}</dd>
                    <dt className="text-muted">Subject</dt>
                    <dd className="font-mono text-[12.5px] text-ink">{topic.subject}</dd>
                  </dl>
                  <p className="mt-5 max-w-[60ch] whitespace-pre-line text-pretty font-serif text-[1.1875rem] leading-[1.5] text-ink/90">
                    {draft}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a ref={mail} href={href} data-cursor="OPEN" className="btn btn-primary group/mail">
                    Open in Mail
                    <ArrowUpRight
                      size={15}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="transition-transform duration-300 ease-out group-hover/mail:translate-x-0.5 group-hover/mail:-translate-y-0.5"
                    />
                  </a>
                  {onCopyText && (
                    <button
                      type="button"
                      onClick={copy}
                      data-cursor="COPY"
                      className="btn btn-outline min-w-[9.5rem]"
                    >
                      <CopyLabel copied={copied} idle="Copy draft" done="Copied" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function ContactFooter({ shortcut, copiedEmail, onCopyEmail, onCopyText }: ContactFooterProps) {
  return (
    <div className="bg-paper pt-4 sm:pt-6">
      <footer
        id="contact"
        tabIndex={-1}
        aria-labelledby="contact-title"
        className="relative rounded-t-[2rem] border-t border-hairline bg-footer-bg text-ink transition-colors duration-500 [--hairline:color-mix(in_srgb,var(--ink)_15%,transparent)] sm:rounded-t-[2.75rem]"
      >
        <div className="mx-auto max-w-[84rem] px-5 pt-20 pb-10 sm:px-8 lg:px-12 lg:pt-28 lg:pb-12">
          {/* Swiss editorial double-rule opening into the closing colophon sheet */}
          <div className="border-t-2 border-ink pt-1">
            <div className="border-t border-hairline pt-10 lg:pt-14">
              <div className="grid items-end gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <p className="font-mono text-[11px] tracking-[0.18em] text-sage uppercase">
                    Contact · Waterloo, Ontario
                  </p>
                  <h2 id="contact-title" className="mt-4 text-balance font-serif text-display tracking-[-0.03em] text-ink">
                    Get in touch
                  </h2>
                </div>
                <div className="lg:col-span-5 lg:pb-2">
                  <p className="inline-flex items-center gap-2 font-mono text-[11.5px] tracking-[0.06em] text-ink">
                    <span className="relative flex size-2 shrink-0" aria-hidden="true">
                      <span className="status-ping absolute inset-0 rounded-full bg-sage" />
                      <span className="relative size-2 rounded-full bg-sage" />
                    </span>
                    Available for Winter 2027 Co-op
                  </p>
                  <p className="mt-3 max-w-[40ch] text-pretty text-[15.5px] leading-relaxed text-muted">
                    Open to software, embedded firmware, and hardware engineering roles. Pick an address below or draft a quick note.
                  </p>
                </div>
              </div>
            </div>
          </div>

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

          <div className="border-b border-hairline py-7 lg:py-9">
            <QuickNote onCopyText={onCopyText} />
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
          <p className="leading-relaxed sm:justify-self-end sm:text-right">
            Press <kbd className="keycap">{shortcut}</kbd> to navigate
            <span className="mt-1 block">
              <kbd className="keycap">T</kbd> theme, <kbd className="keycap">M</kbd> sound,{' '}
              <kbd className="keycap">1</kbd>–<kbd className="keycap">5</kbd> sections
            </span>
          </p>
        </div>
        </div>
      </footer>
    </div>
  )
}
