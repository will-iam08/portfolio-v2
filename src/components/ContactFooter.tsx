import { useEffect, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Variants,
} from 'motion/react'
import { ArrowUpRight, Check, Copy } from 'lucide-react'
import { profile } from '@/data/portfolio'
import type { Locale } from '@/types/portfolio'

type ContactFooterProps = {
  locale: Locale
  shortcut: string
  copiedEmail: string | null
  onCopyEmail: (address?: string) => void
}

const EASE = [0.22, 1, 0.36, 1] as const
const SPRING = { type: 'spring', stiffness: 520, damping: 40 } as const
const PRESS = { type: 'spring', stiffness: 640, damping: 32 } as const
// Reveals shift position and scale only (never opacity), so content can't get stuck invisible.
const VIEWPORT = { once: true, amount: 0.2 } as const

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.12 } },
}
const rise: Variants = {
  hidden: { y: 24 },
  show: { y: 0, transition: { duration: 0.85, ease: EASE } },
}
const arrow: Variants = {
  hover: { x: 2, y: -2 },
}

/** Keeps "co-op" on one line: the hyphen is otherwise a legal break point ("co-" / "op"). */
const noBreak = (text: string) =>
  text.split(/(co-op)/i).map((part, index) =>
    index % 2 ? <span key={index} className="whitespace-nowrap">{part}</span> : part,
  )

const timeOptions = {
  timeZone: 'America/Toronto',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'shortGeneric',
} as const
const clocks = {
  en: new Intl.DateTimeFormat('en-CA', timeOptions),
  zh: new Intl.DateTimeFormat('zh-CN', timeOptions),
}

function WaterlooClock({ locale }: { locale: Locale }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const parts = clocks[locale].formatToParts(now)
  const rawZone = parts.find(part => part.type === 'timeZoneName')?.value
  const zone = locale === 'zh' ? '滑铁卢' : rawZone
  const digits = parts.filter(part => part.type !== 'timeZoneName')
  const secondAt = digits.findIndex(part => part.type === 'second')
  const time = digits.map(part => part.value).join('').trim()
  // Hours and minutes sit still; only the seconds drop in, so the clock ticks without shimmering.
  const head = digits.slice(0, secondAt).map(part => part.value).join('')
  const seconds = digits[secondAt]?.value

  return (
    <p className="surface-inset inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full px-3.5 py-1.5">
      <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
      <time className="tabular-nums text-ink" dateTime={time}>
        {head}
        <motion.span
          key={seconds}
          initial={{ y: 4 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="inline-block"
        >
          {seconds}
        </motion.span>
      </time>
      <span>{zone}</span>
      <span aria-hidden="true">·</span>
      <span>{locale === 'zh' ? '当地时间' : 'local time'}</span>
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
        style={{ x: springX, y: springY }}
        className="link-sweep inline-block min-w-0 break-all text-[clamp(1.75rem,0.9rem+4.4vw,3.75rem)] leading-[1.05] font-semibold tracking-title text-ink transition-colors duration-300 hover:text-accent-fg"
      >
        {children}
      </motion.a>
    </span>
  )
}

export function ContactFooter({ locale, shortcut, copiedEmail, onCopyEmail }: ContactFooterProps) {
  const zh = locale === 'zh'
  const schoolCopied = copiedEmail === profile.email
  const workCopied = copiedEmail === profile.workEmail
  const outbound = [
    { label: 'GitHub', href: profile.githubUrl },
    { label: 'LinkedIn', href: profile.linkedinUrl },
    { label: zh ? '简历 PDF' : 'Résumé PDF', href: profile.resumePdf },
  ]

  return (
    <footer id="contact" tabIndex={-1} aria-labelledby="contact-title">
      <div className="mx-auto max-w-6xl px-5 pt-4 pb-10 sm:px-8">
        <motion.div
          data-reveal
          initial={{ y: 44, scale: 0.97 }}
          whileInView={{ y: 0, scale: 1 }}
          viewport={VIEWPORT}
          transition={{ type: 'spring', stiffness: 130, damping: 24, mass: 1 }}
          className="panel-night relative overflow-hidden rounded-[2rem] px-6 py-14 sm:px-12 sm:py-20 lg:px-16 lg:py-24"
        >
          <motion.div variants={stagger} initial="hidden" whileInView="show" viewport={VIEWPORT} className="relative">
            <motion.h2
              id="contact-title"
              variants={rise}
              className="text-balance text-title font-semibold tracking-title text-ink"
            >
              {zh ? '联系方式' : 'Contact'}
            </motion.h2>

            <motion.p variants={rise} className="mt-4 max-w-2xl text-pretty text-lead text-muted">
              {zh
                ? '欢迎聊聊软件、固件与系统相关的实习机会。'
                : noBreak('Open to conversations about software, firmware, and systems co-op roles.')}
            </motion.p>

            <motion.div variants={rise} className="mt-10 space-y-5 lg:mt-12">
              <div>
                <p className="mb-1.5 font-mono text-[11px] font-medium tracking-[0.14em] text-muted uppercase">
                  {zh ? '学校邮箱 · UWaterloo' : 'University · Co-op'}
                </p>
                <MagneticLink href={`mailto:${profile.email}`}>{profile.email}</MagneticLink>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline/70 pt-5">
                <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-muted uppercase">
                  {zh ? '工作邮箱' : 'Work'}
                </span>
                <a
                  href={`mailto:${profile.workEmail}`}
                  className="font-mono text-base font-medium tracking-tight text-ink transition-colors hover:text-accent-fg sm:text-lg"
                >
                  {profile.workEmail}
                </a>
                <motion.button
                  type="button"
                  onClick={() => onCopyEmail(profile.workEmail)}
                  whileTap={{ scale: 0.97 }}
                  transition={PRESS}
                  className="btn btn-glass py-1.5 px-3 font-mono text-[12px]"
                >
                  {workCopied ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Check size={13} strokeWidth={2.25} aria-hidden="true" />
                      {zh ? '已复制' : 'Copied'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <Copy size={13} strokeWidth={1.75} aria-hidden="true" />
                      {zh ? '复制工作邮箱' : 'Copy work email'}
                    </span>
                  )}
                </motion.button>
              </div>
            </motion.div>

            <motion.div variants={rise} className="mt-10 flex flex-wrap items-center gap-3">
              <motion.button
                type="button"
                onClick={() => onCopyEmail(profile.email)}
                whileTap={{ scale: 0.97 }}
                transition={PRESS}
                className="btn btn-primary min-w-[9.5rem] font-mono text-[13px]"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {schoolCopied ? (
                    <motion.span
                      key="copied"
                      initial={{ y: 10, scale: 0.9 }}
                      animate={{ y: 0, scale: 1 }}
                      exit={{ y: -10, scale: 0.9, transition: { duration: 0.12 } }}
                      transition={SPRING}
                      className="inline-flex items-center gap-2"
                    >
                      <motion.span
                        initial={{ scale: 0.3, rotate: -30 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ ...SPRING, delay: 0.05 }}
                        className="inline-flex"
                        aria-hidden="true"
                      >
                        <Check size={14} strokeWidth={2.25} />
                      </motion.span>
                      {zh ? '已复制' : 'Copied'}
                    </motion.span>
                  ) : (
                    <motion.span
                      key="idle"
                      initial={{ y: 10, scale: 0.9 }}
                      animate={{ y: 0, scale: 1 }}
                      exit={{ y: -10, scale: 0.9, transition: { duration: 0.12 } }}
                      transition={SPRING}
                      className="inline-flex items-center gap-2"
                    >
                      <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
                      {zh ? '复制学校邮箱' : 'Copy UWaterloo email'}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>

              <nav
                aria-label={zh ? '联系方式与简历链接' : 'Contact and résumé links'}
                className="flex flex-wrap items-center gap-3"
              >
                {outbound.map(item => (
                  <motion.a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    whileHover="hover"
                    whileTap={{ scale: 0.97 }}
                    transition={PRESS}
                    className="btn btn-glass"
                  >
                    {item.label}
                    <motion.span variants={arrow} transition={SPRING} className="inline-flex text-muted" aria-hidden="true">
                      <ArrowUpRight size={14} strokeWidth={1.75} />
                    </motion.span>
                  </motion.a>
                ))}
              </nav>
            </motion.div>
          </motion.div>
        </motion.div>

        <div className="mt-8 grid grid-cols-1 gap-3 font-mono text-meta text-muted sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-6">
          <p>
            © {new Date().getFullYear()} William Li · {zh ? '安大略省滑铁卢' : 'Waterloo, ON'}
          </p>
          <WaterlooClock locale={locale} />
          <p className="sm:justify-self-end">
            {zh ? '按 ' : 'Press '}
            <kbd className="keycap">{shortcut}</kbd>
            {zh ? ' 快速导航' : ' to navigate'}
          </p>
        </div>
      </div>
    </footer>
  )
}
