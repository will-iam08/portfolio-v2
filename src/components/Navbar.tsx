import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react'
import { Menu, Moon, Search, Sun, X } from 'lucide-react'
import type { Locale, Theme } from '@/types/portfolio'

type NavbarProps = {
  theme: Theme
  locale: Locale
  shortcut: string
  onToggleTheme: () => void
  onToggleLocale: () => void
  onOpenPalette: () => void
  onNavigate: (sectionId: string) => void
}

const links = [
  { id: 'showcase', en: 'Showcase', zh: '展示' },
  { id: 'projects', en: 'Projects', zh: '项目' },
  { id: 'about', en: 'About', zh: '关于' },
  { id: 'contact', en: 'Contact', zh: '联系' },
] as const

const EASE = [0.22, 1, 0.36, 1] as const
// Critically damped: the pill lands without a wobble.
const PILL_SPRING = { type: 'spring', stiffness: 460, damping: 40, mass: 0.9 } as const
const PRESS_SPRING = { type: 'spring', stiffness: 640, damping: 32 } as const
// How far past the top the bar deepens: enough to be deliberate, not twitchy.
const ELEVATE_AFTER = 16

function useActiveSection() {
  const [active, setActive] = useState<string | undefined>()

  useEffect(() => {
    let frame = 0
    function read() {
      frame = 0
      const line = Math.max(80, window.innerHeight * 0.36)
      const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      // Looked up on every read: a chapter that mounts late (the lazy showcase) is picked up as soon as it exists.
      const sections = links
        .map(({ id }) => document.getElementById(id))
        .filter((section): section is HTMLElement => section !== null)
        .reverse()
      setActive((atBottom ? sections[0] : sections.find(section => section.getBoundingClientRect().top <= line))?.id)
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(read)
    }
    const resize = new ResizeObserver(schedule)
    resize.observe(document.body)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  return active
}

/** Swaps a glyph with a short turn; decorative only, the button keeps its aria-label. */
function IconSwap({ id, children }: { id: string; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={id}
        className="inline-flex"
        initial={{ rotate: -75, scale: 0.55, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        exit={{ rotate: 75, scale: 0.55, opacity: 0 }}
        transition={{ duration: 0.16, ease: EASE }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  )
}

export function Navbar({
  theme, locale, shortcut, onToggleTheme, onToggleLocale, onOpenPalette, onNavigate,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(() => window.scrollY > ELEVATE_AFTER)
  const headerRef = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const active = useActiveSection()
  const reduced = useReducedMotion()
  const zh = locale === 'zh'

  // Scroll progress glides along the bar's bottom hairline. Sprung, so it trails the page a
  // touch and settles; with reduced motion it simply tracks the scroll position.
  const { scrollY, scrollYProgress } = useScroll()
  const glide = useSpring(scrollYProgress, { stiffness: 150, damping: 26, mass: 0.35, restDelta: 0.0005 })
  useMotionValueEvent(scrollY, 'change', latest => {
    const next = latest > ELEVATE_AFTER
    setScrolled(current => (current === next ? current : next))
  })

  useEffect(() => {
    if (!menuOpen) return
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const desktop = window.matchMedia('(min-width: 48rem)')
    const close = () => setMenuOpen(false)
    document.addEventListener('pointerdown', dismiss)
    desktop.addEventListener('change', close)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      desktop.removeEventListener('change', close)
    }
  }, [menuOpen])

  function navigate(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    setMenuOpen(false)
    onNavigate(id)
  }

  return (
    <header
      ref={headerRef}
      data-scrolled={scrolled}
      className="sticky top-0 z-40"
      onBlur={event => {
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false)
      }}
      onKeyDown={event => {
        if (menuOpen && event.key === 'Escape') {
          event.preventDefault()
          setMenuOpen(false)
          menuButton.current?.focus()
        }
      }}
    >
      {/* The frosted layer is a sibling of the menu: a backdrop filter nested in another one
          only sees its parent, so keeping them apart lets the menu blur the page itself. */}
      <div aria-hidden="true" className="nav-glass pointer-events-none absolute inset-0" />

      <nav
        aria-label={zh ? '主导航' : 'Primary'}
        className="relative mx-auto flex h-[var(--nav-height)] max-w-6xl items-center justify-between gap-2 px-5 sm:gap-4 sm:px-8"
      >
        <a href="#top" onClick={event => navigate(event, 'top')} className="group flex items-baseline gap-2.5">
          <span className="text-[15px] font-semibold tracking-title text-ink">William Li</span>
          <span className="hidden font-mono text-[11px] text-muted transition-colors duration-200 group-hover:text-accent-fg lg:inline">
            {zh ? '滑铁卢 · 计算机工程' : 'CE / UW'}
          </span>
          <span className="sr-only">{zh ? '，回到顶部' : ', back to top'}</span>
        </a>

        <div className="flex items-center gap-1 sm:gap-2">
          <ul role="list" className="mr-2 hidden items-center gap-0.5 md:flex">
            {links.map(link => (
              <li key={link.id}>
                <a
                  href={`#${link.id}`}
                  aria-current={active === link.id ? 'location' : undefined}
                  onClick={event => navigate(event, link.id)}
                  className="relative isolate inline-flex h-8 items-center rounded-full px-3.5 text-sm text-muted transition-colors duration-200 hover:bg-ink/[0.04] hover:text-ink aria-[current=location]:text-ink"
                >
                  {/* One shared pill: it travels between links as the active section changes.
                      With reducedMotion="user" (App) the layout animation is skipped and it simply jumps. */}
                  {active === link.id && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={PILL_SPRING}
                      className="absolute inset-0 -z-10 rounded-full bg-ink/[0.07] shadow-[inset_0_1px_0_rgb(255_255_255/0.55),inset_0_0_0_1px_rgb(15_23_42/0.06)] dark:bg-white/[0.1] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.12),inset_0_0_0_1px_rgb(255_255_255/0.06)]"
                      aria-hidden="true"
                    />
                  )}
                  {link[locale]}
                </a>
              </li>
            ))}
          </ul>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={PRESS_SPRING}
            onClick={event => {
              event.currentTarget.focus({ preventScroll: true })
              setMenuOpen(false)
              onOpenPalette()
            }}
            aria-haspopup="dialog"
            aria-keyshortcuts="Meta+K Control+K"
            className="nav-btn whitespace-nowrap font-mono sm:px-2.5"
          >
            <Search size={15} aria-hidden="true" className="md:hidden" />
            <span className="hidden md:inline">{shortcut}</span>
            <span className="sr-only">{zh ? '打开命令面板' : 'Open command palette'}</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={PRESS_SPRING}
            onClick={onToggleLocale}
            aria-label={zh ? 'EN / 中文，切换到英语' : 'EN / 中文, switch to Simplified Chinese'}
            className="nav-btn gap-1.5 whitespace-nowrap sm:px-2.5"
          >
            <span lang="en" className={zh ? 'text-muted' : 'text-ink'}>EN</span>
            <span aria-hidden="true">/</span>
            <span lang="zh-CN" className={zh ? 'text-ink' : 'text-muted'}>中文</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={PRESS_SPRING}
            onClick={onToggleTheme}
            aria-label={theme === 'dark'
              ? (zh ? '切换到浅色模式' : 'Switch to light mode')
              : (zh ? '切换到深色模式' : 'Switch to dark mode')}
            className="nav-btn w-9 px-0"
          >
            <IconSwap id={theme}>
              {theme === 'dark'
                ? <Sun size={15} strokeWidth={1.75} aria-hidden="true" />
                : <Moon size={15} strokeWidth={1.75} aria-hidden="true" />}
            </IconSwap>
          </motion.button>

          <motion.button
            ref={menuButton}
            type="button"
            whileTap={{ scale: 0.88 }}
            transition={PRESS_SPRING}
            onClick={() => setMenuOpen(open => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={zh ? '导航菜单' : 'Navigation menu'}
            className="nav-btn w-9 px-0 md:hidden"
          >
            <IconSwap id={menuOpen ? 'close' : 'open'}>
              {menuOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
            </IconSwap>
          </motion.button>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              id="mobile-menu"
              data-lenis-prevent
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="glass absolute inset-x-3 top-[calc(100%+0.5rem)] max-h-[calc(100dvh-var(--nav-height)-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl p-2 sm:inset-x-5 md:hidden"
            >
              <ul role="list">
                {links.map(link => (
                  <li key={link.id}>
                    <a
                      href={`#${link.id}`}
                      aria-current={active === link.id ? 'location' : undefined}
                      onClick={event => navigate(event, link.id)}
                      className="block rounded-xl px-4 py-3.5 text-base text-ink transition-colors duration-200 hover:bg-ink/[0.05] aria-[current=location]:bg-ink/[0.06] aria-[current=location]:text-accent-fg"
                    >
                      {link[locale]}
                    </a>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Scroll progress rail, riding the bar's bottom hairline across the full width */}
      <motion.span
        aria-hidden="true"
        style={{ scaleX: reduced ? scrollYProgress : glide }}
        className="pointer-events-none absolute inset-x-0 -bottom-px h-[2px] origin-left bg-gradient-to-r from-accent via-sky-300 to-accent-2 shadow-[0_0_12px_color-mix(in_srgb,var(--accent)_55%,transparent)]"
      />
    </header>
  )
}
