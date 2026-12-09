import { Fragment, useRef } from 'react'
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from 'motion/react'
import { ArrowUpRight, Check, Copy, FileText, MapPin } from 'lucide-react'
import { profile, t } from '@/data/portfolio'
import { SignalStrip } from '@/components/SignalStrip'
import type { Locale, Theme } from '@/types/portfolio'

type HeroProps = {
  theme: Theme
  locale: Locale
  copied: boolean
  onCopyEmail: () => void
  paused?: boolean
}

const EASE = [0.22, 1, 0.36, 1] as const
const SPRING = { type: 'spring', stiffness: 520, damping: 40 } as const
const PRESS = { type: 'spring', stiffness: 640, damping: 32 } as const
const LIFT = { type: 'spring', stiffness: 380, damping: 30 } as const

// The one orchestrated moment on the page. Transform only: content is readable from frame one.
const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
}

const item: Variants = {
  hidden: { y: 24 },
  show: { y: 0, transition: { duration: 0.95, ease: EASE } },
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

export function Hero({ theme, locale, copied, onCopyEmail, paused = false }: HeroProps) {
  const zh = locale === 'zh'
  const sectionRef = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  // Depth choreography. As the page scrolls toward the showcase, three layers move at three
  // speeds: the studio light lags behind, the stage trails the text a little, and the text
  // rises ahead of the page. Positions only, so nothing ever loses legibility.
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] })
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -28])
  const stageY = useTransform(scrollYProgress, [0, 1], [0, 16])
  const washY = useTransform(scrollYProgress, [0, 1], [0, 96])

  const location = zh ? '安大略省滑铁卢' : 'Waterloo, ON'
  const program = zh ? '计算机工程学士（合作教育）' : 'BASc Computer Engineering (Co-op)'
  const status = zh
    ? '寻找 2027 冬季 软件 / 固件 实习'
    : 'Seeking Winter 2027 SWE / Firmware Co-op'

  return (
    <section
      ref={sectionRef}
      id="top"
      tabIndex={-1}
      aria-labelledby="hero-title"
      className="relative isolate overflow-x-clip"
    >
      {/* Studio light: the farthest layer */}
      <motion.div
        aria-hidden="true"
        style={reduced ? undefined : { y: washY }}
        className="wash-hero pointer-events-none absolute inset-x-0 -top-24 -z-10 h-[calc(100%+6rem)]"
      />

      <motion.div
        style={reduced ? undefined : { y: contentY }}
        className="relative mx-auto max-w-6xl px-5 pt-14 pb-16 sm:px-8 lg:pt-20 lg:pb-24"
      >
        <motion.div variants={container} initial="hidden" animate="show">
          <motion.div
            variants={item}
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
          >
            <ul role="list" className="flex flex-wrap items-center gap-2">
              <li className="glass inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3.5 pl-2.5 text-[13px] font-medium text-ink">
                <MapPin size={14} strokeWidth={1.9} className="text-accent-fg" aria-hidden="true" />
                {location}
              </li>
              <li className="surface-inset inline-flex items-center rounded-full px-3.5 py-1.5 text-[13px] text-muted">
                {noBreak(program)}
              </li>
            </ul>
            <p className="inline-flex items-center gap-2.5 text-[13px] font-medium text-ink">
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
            className="display-sheen mt-8 text-display font-semibold tracking-display lg:mt-10"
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
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={PRESS}
              className="btn btn-primary"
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
                className="btn btn-glass"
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
              className="btn btn-glass min-w-[10.5rem] font-mono text-[13px]"
            >
              {/* The glyph and label swap together: the old state leaves, the new one springs in */}
              <AnimatePresence mode="wait" initial={false}>
                {copied ? (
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
                      className="inline-flex text-accent-fg"
                      aria-hidden="true"
                    >
                      <Check size={15} strokeWidth={2.25} />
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
                    <Copy size={15} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
                    {zh ? '复制邮箱' : 'Copy email'}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </motion.div>

          {/* Metrics: each card springs up in turn as it enters view, and lifts when touched */}
          <motion.dl variants={item} className="stat-grid mt-12 lg:mt-16">
            {profile.stats.map((stat, index) => (
              <motion.div
                key={stat.label.en}
                initial={{ y: 28, scale: 0.95 }}
                whileInView={{ y: 0, scale: 1, transition: { type: 'spring', stiffness: 190, damping: 22, delay: index * 0.07 } }}
                whileHover={{ y: -4, transition: LIFT }}
                viewport={{ once: true, amount: 0.4 }}
                className="surface surface--lift flex min-w-0 flex-col rounded-2xl px-4 py-4 sm:px-5 sm:py-5"
              >
                <dt className="order-2 mt-1.5 text-meta leading-snug text-muted">
                  {t(stat.label, locale)}
                </dt>
                <dd className="break-words font-mono text-xl font-medium tabular-nums tracking-tight text-ink sm:text-2xl">
                  {t(stat.value, locale)}
                </dd>
              </motion.div>
            ))}
          </motion.dl>

          {/* The stage for the live signal. The strip is a finished panel of its own, so the stage
              adds only room and light: a pool of accent glow beneath it, as if it floats. It is
              the mid-ground layer, trailing the text a little as you scroll. */}
          <motion.div variants={item} className="mt-12 lg:mt-16">
            <motion.div style={reduced ? undefined : { y: stageY }} className="relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[5%] -bottom-5 h-14 rounded-[50%] bg-accent/30 opacity-60 blur-2xl dark:opacity-45"
              />
              <SignalStrip theme={theme} locale={locale} paused={paused} />
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>
    </section>
  )
}
