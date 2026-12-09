import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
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
  const link = 'group inline-flex min-h-8 items-center gap-1.5 text-sm text-muted hover:text-ink'
  const arrow = 'motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5'

  return (
    <footer id="contact" tabIndex={-1} aria-labelledby="contact-title" className="border-t border-hairline">
      <div className="mx-auto max-w-6xl px-5 pt-16 pb-10 sm:px-8 lg:pt-24">
        <motion.div
          initial={{ y: 12 }}
          whileInView={{ y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55, ease: EASE }}
        >
          <h2 id="contact-title" className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-accent-fg">
            04 // {zh ? '联系方式' : 'Contact'}
          </h2>
          <p className="mt-4 max-w-xl text-lg text-muted">
            {zh
              ? '欢迎聊聊软件、固件与系统相关的实习机会。'
              : 'Open to conversations about software, firmware, and systems co-op roles.'}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              href={`mailto:${profile.email}`}
              className="min-w-0 break-all text-3xl font-semibold tracking-tight text-ink hover:text-accent-fg sm:text-5xl lg:text-6xl"
            >
              {profile.email}
            </a>
            <button
              type="button"
              onClick={onCopyEmail}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-hairline px-2.5 py-1.5 font-mono text-[11px] text-muted hover:border-ink/30 hover:text-ink"
            >
              {copied ? (
                <>
                  <Check size={13} strokeWidth={2} className="text-accent-fg" aria-hidden="true" />
                  {zh ? '已复制' : 'Copied'}
                </>
              ) : (
                <>
                  <Copy size={13} strokeWidth={1.75} aria-hidden="true" />
                  {zh ? '复制邮箱' : 'Copy email'}
                </>
              )}
            </button>
          </div>

          <nav
            aria-label={zh ? '联系方式与简历链接' : 'Contact and résumé links'}
            className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-hairline pt-6"
          >
            <a href={profile.githubUrl} target="_blank" rel="noopener noreferrer" className={link}>
              GitHub
              <ArrowUpRight size={14} strokeWidth={1.75} className={arrow} aria-hidden="true" />
            </a>
            <a href={profile.linkedinUrl} target="_blank" rel="noopener noreferrer" className={link}>
              LinkedIn
              <ArrowUpRight size={14} strokeWidth={1.75} className={arrow} aria-hidden="true" />
            </a>
            <a href={profile.resumePdf} target="_blank" rel="noopener noreferrer" className={link}>
              {zh ? '简历 PDF' : 'Résumé PDF'}
              <ArrowUpRight size={14} strokeWidth={1.75} className={arrow} aria-hidden="true" />
            </a>
          </nav>
        </motion.div>

        <div className="mt-16 flex flex-col gap-3 border-t border-hairline pt-6 font-mono text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} William Li · {zh ? '安大略省滑铁卢' : 'Waterloo, ON'}
          </p>
          <WaterlooClock locale={locale} />
          <p>
            {zh ? '按 ' : 'Press '}
            <kbd className="rounded border border-hairline px-1.5 py-0.5 text-ink">{shortcut}</kbd>
            {zh ? ' 快速导航' : ' to navigate'}
          </p>
        </div>
      </div>
    </footer>
  )
}
