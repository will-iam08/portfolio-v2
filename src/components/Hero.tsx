import { Fragment } from 'react'
import { motion, type Variants } from 'motion/react'
import { ArrowUpRight, Check, Copy, FileText } from 'lucide-react'
import { profile, t } from '@/data/portfolio'
import { SignalStrip } from '@/components/SignalStrip'
import type { Locale, Theme } from '@/types/portfolio'

type HeroProps = {
  theme: Theme
  locale: Locale
  copied: boolean
  onCopyEmail: () => void
}

const EASE = [0.22, 1, 0.36, 1] as const
const SPRING = { type: 'spring', stiffness: 520, damping: 40 } as const
const PRESS = { type: 'spring', stiffness: 640, damping: 32 } as const

// The one orchestrated moment on the page. Transform only: content is readable from frame one.
const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.075, delayChildren: 0.04 } },
}

const item: Variants = {
  hidden: { y: 22 },
  show: { y: 0, transition: { duration: 0.8, ease: EASE } },
}

const arrow: Variants = {
  hover: { x: 2, y: -2 },
}

/** Keeps "Co-op" on one line: the hyphen is otherwise a legal break point ("Co-" / "op"). */
const noBreak = (text: string) =>
  text.split(/(co-op)/i).map((part, index) =>
    index % 2 ? <span key={index} className="whitespace-nowrap">{part}</span> : part,
  )

/**
 * CJK has no spaces to wrap on, so a narrow line can split a word ("软 / 件"). Keeping each
 * clause whole makes the line break between clauses instead. Surrounding spaces stay outside
 * the clause so they remain real, collapsible wrap points.
 */
const clauses = (text: string, boundary: RegExp) =>
  (text.match(boundary) ?? [text]).map((part, index) => {
    const [, lead = '', body = '', tail = ''] = part.match(/^(\s*)(.*?)(\s*)$/) ?? []
    return (
      <Fragment key={index}>
        {lead}
        <span className="inline-block">{body}</span>
        {tail}
      </Fragment>
    )
  })
const PUNCTUATION_CLAUSE = /[^、，；：]+[、，；：]?/g
const DOT_CLAUSE = /[^·]+·?/g

/**
 * "<who> · <what>" is set as two lines: it never breaks mid-clause (no "Seeking a" left
 * dangling, no "寻 / 找" split) and never opens a line with the separator. The dot stays in
 * the text for assistive tech and copy/paste, but is not drawn.
 */
function Headline({ text, zh }: { text: string; zh: boolean }) {
  const phrase = (part: string) => (zh ? clauses(part, PUNCTUATION_CLAUSE) : noBreak(part))
  const [who, ...what] = text.split(/\s*·\s*/)
  if (what.length === 0) return <>{phrase(text)}</>
  return (
    <>
      <span className="block">
        {phrase(who)}
        <span className="sr-only"> · </span>
      </span>
      <span className="block">{phrase(what.join(' · '))}</span>
    </>
  )
}

export function Hero({ theme, locale, copied, onCopyEmail }: HeroProps) {
  const zh = locale === 'zh'

  const eyebrow = zh
    ? '安大略省滑铁卢 · 计算机工程学士（合作教育）'
    : 'WATERLOO, ON · BASc COMPUTER ENGINEERING (CO-OP)'
  const status = zh
    ? '寻找 2027 冬季 软件 / 固件 实习'
    : 'Seeking Winter 2027 SWE / Firmware Co-op'

  const btnBase =
    'inline-flex h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-medium transition-colors duration-200'
  const btnSecondary = `${btnBase} border border-hairline bg-elevated text-ink hover:border-ink/40`

  return (
    <section id="top" tabIndex={-1} aria-labelledby="hero-title" className="relative overflow-x-clip">
      {/* Architectural grid: its rules start on the content edge, faded toward the fold */}
      <div
        aria-hidden
        className="hero-grid mask-fade-b pointer-events-none absolute inset-0 opacity-60"
      />

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="relative mx-auto max-w-6xl px-5 pb-14 pt-14 sm:px-8 lg:pb-20 lg:pt-20"
      >
        <motion.div
          variants={item}
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
        >
          {/* normal-case: the string is typed as written, so "BASc" keeps its lowercase c */}
          <p className="kicker normal-case" data-index="00">
            {zh ? clauses(eyebrow, DOT_CLAUSE) : eyebrow}
          </p>
          <p className="inline-flex items-center gap-2.5 font-mono text-meta text-ink">
            <span className="relative flex size-2 shrink-0" aria-hidden="true">
              <span className="status-ping absolute inset-0 rounded-full bg-accent" />
              <span className="relative size-2 rounded-full bg-accent" />
            </span>
            {status}
          </p>
        </motion.div>

        <motion.h1
          id="hero-title"
          variants={item}
          className="mt-8 text-display font-semibold tracking-display text-ink lg:mt-10"
        >
          {t(profile.name, locale)}
        </motion.h1>

        <motion.p
          variants={item}
          className="mt-7 max-w-3xl text-balance text-lead font-medium tracking-title text-ink"
        >
          <Headline text={t(profile.headline, locale)} zh={zh} />
        </motion.p>

        <motion.p
          variants={item}
          className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-muted sm:text-[17px]"
        >
          {noBreak(t(profile.bio, locale))}
        </motion.p>

        <motion.div variants={item} className="mt-10 flex flex-wrap items-center gap-3">
          <motion.a
            href={profile.resumePdf}
            target="_blank"
            rel="noopener noreferrer"
            whileTap={{ scale: 0.97 }}
            transition={PRESS}
            className={`${btnBase} bg-ink text-paper hover:opacity-90`}
          >
            <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
            {zh ? '查看简历' : 'View Resume'}
          </motion.a>
          {[
            { label: 'GitHub', href: profile.githubUrl },
            { label: 'LinkedIn', href: profile.linkedinUrl },
          ].map(link => (
            <motion.a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              whileHover="hover"
              whileTap={{ scale: 0.97 }}
              transition={PRESS}
              className={btnSecondary}
            >
              {link.label}
              <motion.span variants={arrow} transition={SPRING} className="inline-flex text-muted" aria-hidden="true">
                <ArrowUpRight size={15} strokeWidth={1.75} />
              </motion.span>
            </motion.a>
          ))}
          <motion.button
            type="button"
            onClick={onCopyEmail}
            whileTap={{ scale: 0.97 }}
            transition={PRESS}
            className={`${btnSecondary} min-w-[10.5rem] font-mono text-[13px]`}
          >
            {copied ? (
              <motion.span
                key="copied"
                initial={{ y: 8 }}
                animate={{ y: 0 }}
                transition={SPRING}
                className="inline-flex items-center gap-2"
              >
                <motion.span
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={SPRING}
                  className="inline-flex text-accent-fg"
                  aria-hidden="true"
                >
                  <Check size={15} strokeWidth={2} />
                </motion.span>
                {zh ? '已复制' : 'Copied'}
              </motion.span>
            ) : (
              <span key="idle" className="inline-flex items-center gap-2">
                <Copy size={15} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
                {zh ? '复制邮箱' : 'Copy email'}
              </span>
            )}
          </motion.button>
        </motion.div>

        {/* Metric strip — 1px hairline cells; one row from lg up, no orphaned cell below */}
        <motion.dl
          variants={item}
          className="stat-grid mt-12 border-l border-t border-hairline bg-elevated/60 lg:mt-16"
        >
          {profile.stats.map(stat => (
            <div
              key={stat.label.en}
              className="flex min-w-0 flex-col border-b border-r border-hairline px-4 py-4 sm:px-5 sm:py-5 lg:px-4"
            >
              <dt className="order-2 mt-1.5 text-meta leading-snug text-muted">
                {t(stat.label, locale)}
              </dt>
              <dd className="break-words font-mono text-xl font-medium tabular-nums tracking-title text-ink sm:text-2xl">
                {t(stat.value, locale)}
              </dd>
            </div>
          ))}
        </motion.dl>

        <motion.div variants={item} className="mt-10">
          <SignalStrip theme={theme} locale={locale} />
        </motion.div>
      </motion.div>
    </section>
  )
}
