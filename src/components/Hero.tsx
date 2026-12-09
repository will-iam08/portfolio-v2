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

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
}

const item: Variants = {
  hidden: { y: 12 },
  show: { y: 0, transition: { duration: 0.6, ease: EASE } },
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
    'inline-flex h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-medium'
  const btnSecondary = `${btnBase} border border-hairline bg-elevated text-ink hover:border-ink/40`

  return (
    <section id="top" tabIndex={-1} aria-labelledby="hero-title" className="relative overflow-x-clip">
      {/* Architectural grid, faded toward the fold */}
      <div
        aria-hidden
        className="bg-swiss-grid mask-fade-b pointer-events-none absolute inset-0 opacity-60"
      />

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="relative mx-auto max-w-6xl px-5 pb-14 pt-16 sm:px-8 lg:pb-20 lg:pt-24"
      >
        <motion.div variants={item} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            {eyebrow}
          </p>
          <p className="inline-flex items-center gap-2 font-mono text-[11px] text-accent-fg">
            <span className="size-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            {status}
          </p>
        </motion.div>

        <motion.h1
          id="hero-title"
          variants={item}
          className="mt-8 text-6xl font-semibold leading-[0.95] tracking-tighter text-ink sm:text-7xl lg:text-8xl"
        >
          {t(profile.name, locale)}
        </motion.h1>

        <motion.p
          variants={item}
          className="mt-6 max-w-3xl text-balance text-xl font-medium leading-snug tracking-tight text-ink sm:text-2xl"
        >
          {t(profile.headline, locale)}
        </motion.p>

        <motion.p
          variants={item}
          className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-muted sm:text-[17px]"
        >
          {t(profile.bio, locale)}
        </motion.p>

        <motion.div variants={item} className="mt-10 flex flex-wrap items-center gap-3">
          <a
            href={profile.resumePdf}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btnBase} bg-ink text-paper hover:opacity-90`}
          >
            <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
            {zh ? '查看简历' : 'View Resume'}
          </a>
          <a href={profile.githubUrl} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
            GitHub
            <ArrowUpRight size={15} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
          </a>
          <a href={profile.linkedinUrl} target="_blank" rel="noopener noreferrer" className={btnSecondary}>
            LinkedIn
            <ArrowUpRight size={15} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={onCopyEmail}
            className={`${btnSecondary} min-w-[10.5rem] font-mono text-[13px]`}
          >
            {copied ? (
              <>
                <Check size={15} strokeWidth={2} className="text-accent-fg" aria-hidden="true" />
                {zh ? '已复制' : 'Copied'}
              </>
            ) : (
              <>
                <Copy size={15} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
                {zh ? '复制邮箱' : 'Copy email'}
              </>
            )}
          </button>
        </motion.div>

        {/* Metric strip — 1px hairline cells */}
        <motion.dl
          variants={item}
          className="mt-14 grid grid-cols-2 border-l border-t border-hairline bg-elevated/60 sm:grid-cols-4 lg:mt-20"
        >
          {profile.stats.map((stat) => (
            <div
              key={stat.label.en}
              className="flex flex-col border-b border-r border-hairline px-5 py-5"
            >
              <dt className="order-2 mt-1 font-mono text-[11px] uppercase tracking-wider text-muted">
                {t(stat.label, locale)}
              </dt>
              <dd className="font-mono text-2xl font-medium tabular-nums tracking-tight text-ink sm:text-3xl">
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
