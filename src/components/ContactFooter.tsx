import { useEffect, useState } from 'react'
import { motion, type Variants } from 'motion/react'
import { ArrowUpRight, Check, Copy } from 'lucide-react'
import { profile } from '@/data/portfolio'
import type { Locale } from '@/types/portfolio'

type ContactFooterProps = {
  locale: Locale
  shortcut: string
  copied: boolean
  onCopyEmail: () => void
}

const EASE = [0.22, 1, 0.36, 1] as const
const SPRING = { type: 'spring', stiffness: 520, damping: 40 } as const
const PRESS = { type: 'spring', stiffness: 640, damping: 32 } as const

// Reveals shift position only (never opacity), so content can't get stuck invisible.
const reveal = {
  initial: { y: 14 },
  whileInView: { y: 0 },
  viewport: { once: true, amount: 0.12 },
  transition: { duration: 0.7, ease: EASE },
} as const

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
  const time = parts.filter(part => part.type !== 'timeZoneName').map(part => part.value).join('').trim()
  const zone = parts.find(part => part.type === 'timeZoneName')?.value

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
      <time className="tabular-nums text-ink" dateTime={time}>{time}</time>
      <span>{zone}</span>
      <span aria-hidden="true">·</span>
      <span>{locale === 'zh' ? '当地时间' : 'local time'}</span>
    </p>
  )
}

export function ContactFooter({ locale, shortcut, copied, onCopyEmail }: ContactFooterProps) {
  const zh = locale === 'zh'
  const link = 'group inline-flex min-h-8 items-center gap-1.5 text-sm text-muted transition-colors duration-200 hover:text-ink'
  const outbound = [
    { label: 'GitHub', href: profile.githubUrl },
    { label: 'LinkedIn', href: profile.linkedinUrl },
    { label: zh ? '简历 PDF' : 'Résumé PDF', href: profile.resumePdf },
  ]

  return (
    <footer id="contact" tabIndex={-1} aria-labelledby="contact-title">
      <div className="mx-auto max-w-6xl px-5 pb-10 sm:px-8">
        <motion.header data-reveal {...reveal} className="folio">
          {/* The address below is this section's title; the heading is its folio label. */}
          <h2 id="contact-title" className="kicker" data-index="04">
            {zh ? '联系方式' : 'Contact'}
          </h2>
        </motion.header>

        <motion.div data-reveal {...reveal}>
          <p className="max-w-2xl text-pretty text-lead text-muted">
            {zh
              ? '欢迎聊聊软件、固件与系统相关的实习机会。'
              : noBreak('Open to conversations about software, firmware, and systems co-op roles.')}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-4">
            <a
              href={`mailto:${profile.email}`}
              className="link-sweep min-w-0 break-all text-[clamp(1.75rem,0.9rem+4.4vw,3.75rem)] leading-[1.05] font-semibold tracking-title text-ink transition-colors duration-200 hover:text-accent-fg"
            >
              {profile.email}
            </a>
            <motion.button
              type="button"
              onClick={onCopyEmail}
              whileTap={{ scale: 0.96 }}
              transition={PRESS}
              className="inline-flex min-h-9 min-w-[8.5rem] shrink-0 items-center justify-center rounded-md border border-hairline px-2.5 py-1.5 font-mono text-meta text-muted transition-colors duration-200 hover:border-ink/30 hover:text-ink"
            >
              {copied ? (
                <motion.span
                  key="copied"
                  initial={{ y: 8 }}
                  animate={{ y: 0 }}
                  transition={SPRING}
                  className="inline-flex items-center gap-1.5"
                >
                  <motion.span
                    initial={{ scale: 0.4 }}
                    animate={{ scale: 1 }}
                    transition={SPRING}
                    className="inline-flex text-accent-fg"
                    aria-hidden="true"
                  >
                    <Check size={13} strokeWidth={2} />
                  </motion.span>
                  {zh ? '已复制' : 'Copied'}
                </motion.span>
              ) : (
                <span key="idle" className="inline-flex items-center gap-1.5">
                  <Copy size={13} strokeWidth={1.75} aria-hidden="true" />
                  {zh ? '复制邮箱' : 'Copy email'}
                </span>
              )}
            </motion.button>
          </div>

          <nav
            aria-label={zh ? '联系方式与简历链接' : 'Contact and résumé links'}
            className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-hairline pt-6"
          >
            {outbound.map(item => (
              <motion.a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                whileHover="hover"
                className={link}
              >
                <span className="relative">
                  {item.label}
                  <span
                    aria-hidden="true"
                    className="ease-out-expo absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-current transition-transform duration-500 group-hover:scale-x-100 group-focus-visible:scale-x-100"
                  />
                </span>
                <motion.span variants={arrow} transition={SPRING} className="inline-flex" aria-hidden="true">
                  <ArrowUpRight size={14} strokeWidth={1.75} />
                </motion.span>
              </motion.a>
            ))}
          </nav>
        </motion.div>

        <div className="mt-14 grid grid-cols-1 gap-3 border-t border-hairline pt-6 font-mono text-meta text-muted sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-6">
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
