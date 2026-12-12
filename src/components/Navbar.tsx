import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactNode, RefObject } from 'react'
import {
  AnimatePresence,
  motion,
  type Variants,
} from 'motion/react'
import { Menu, Moon, Search, Sun, Volume2, VolumeX, X } from 'lucide-react'
import type { Theme } from '@/types/portfolio'

type NavbarProps = {
  theme: Theme
  shortcut: string
  soundEnabled: boolean
  onToggleTheme: () => void
  onToggleSound: () => void
  onOpenPalette: () => void
  onNavigate: (sectionId: string) => void
}

const links = [
  { id: 'showcase', label: 'MotionTrack' },
  { id: 'projects', label: 'Projects' },
  { id: 'about', label: 'About' },
  { id: 'theatre', label: 'Theatre' },
  { id: 'contact', label: 'Contact' },
] as const

const EASE = [0.22, 1, 0.36, 1] as const
// Critically damped: the underline lands without a wobble.
const INDICATOR_SPRING = { type: 'spring', stiffness: 520, damping: 44, mass: 0.8 } as const
const PRESS_SPRING = { type: 'spring', stiffness: 640, damping: 32 } as const
// How far past the top the bar becomes paper: enough to be deliberate, not twitchy.
const ELEVATE_AFTER = 12

const menuList: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035, delayChildren: 0.04 } },
}
const menuItem: Variants = {
  hidden: { y: 8, opacity: 0 },
  show: { y: 0, opacity: 1, transition: { duration: 0.32, ease: EASE } },
}

function useActiveSection(progressRef: RefObject<HTMLSpanElement | null>, onScrolledChange: (scrolled: boolean) => void) {
  const [active, setActive] = useState<string | undefined>()

  useEffect(() => {
    let frame = 0
    let maxScroll = 1
    let lastScrolled = window.scrollY > ELEVATE_AFTER
    let stops: { id: (typeof links)[number]['id']; top: number }[] = []

    function measure() {
      const y = window.scrollY
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      stops = links
        .map(({ id }) => {
          const el = document.getElementById(id)
          return el ? { id, top: el.getBoundingClientRect().top + y } : null
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
        .reverse()
      read()
    }

    function read() {
      frame = 0
      const y = window.scrollY
      const nextScrolled = y > ELEVATE_AFTER
      if (nextScrolled !== lastScrolled) {
        lastScrolled = nextScrolled
        onScrolledChange(nextScrolled)
      }
      if (progressRef.current) {
        const p = Math.min(1, Math.max(0, y / maxScroll))
        progressRef.current.style.transform = `scaleX(${p.toFixed(4)})`
      }
      const line = y + Math.max(80, window.innerHeight * 0.36)
      const atBottom = y > 0 && y >= maxScroll - 2
      const next = (atBottom ? stops[0] : stops.find(section => section.top <= line))?.id
      setActive(current => (current === next ? current : next))
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(read)
    }

    const resize = new ResizeObserver(measure)
    resize.observe(document.body)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', measure, { passive: true })
    measure()
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', measure)
    }
  }, [onScrolledChange, progressRef])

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

export function Navbar({ theme, shortcut, soundEnabled, onToggleTheme, onToggleSound, onOpenPalette, onNavigate }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(() => window.scrollY > ELEVATE_AFTER)
  const headerRef = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const progressRef = useRef<HTMLSpanElement>(null)
  const active = useActiveSection(progressRef, setScrolled)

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
      <div aria-hidden="true" className="nav-bar pointer-events-none absolute inset-0" />

      <nav
        aria-label="Primary"
        className="relative mx-auto flex h-[var(--nav-height)] max-w-[84rem] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12"
      >
        <a href="#top" onClick={event => navigate(event, 'top')} className="inline-flex items-baseline">
          <span className="font-serif text-[1.65rem] leading-none tracking-[-0.015em] text-ink">William Li</span>
          <span className="sr-only">, back to top</span>
        </a>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ul role="list" className="mr-2 hidden items-center gap-1 md:flex">
            {links.map(link => (
              <li key={link.id}>
                <a
                  href={`#${link.id}`}
                  aria-current={active === link.id ? 'location' : undefined}
                  onClick={event => navigate(event, link.id)}
                  className="relative inline-flex h-9 items-center px-3 text-[13.5px] font-medium text-muted transition-colors duration-200 hover:text-ink aria-[current=location]:text-ink"
                >
                  {link.label}
                  {/* One shared underline: it travels between links as the active section changes.
                      With reducedMotion="user" (App) the layout animation is skipped and it simply jumps. */}
                  {active === link.id && (
                    <motion.span
                      layoutId="nav-indicator"
                      transition={INDICATOR_SPRING}
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-1 h-px bg-ink"
                    />
                  )}
                </a>
              </li>
            ))}
          </ul>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={PRESS_SPRING}
            onClick={event => {
              event.currentTarget.focus({ preventScroll: true })
              setMenuOpen(false)
              onOpenPalette()
            }}
            aria-haspopup="dialog"
            aria-keyshortcuts="Meta+K Control+K"
            className="nav-btn whitespace-nowrap font-mono"
          >
            <Search size={15} strokeWidth={1.75} aria-hidden="true" className="md:hidden" />
            <span aria-hidden="true" className="hidden md:inline">{shortcut}</span>
            <span className="sr-only">Open command palette</span>
          </motion.button>

          {/* A toggle keeps one name and says its state with aria-pressed: "Tactile sound, pressed". */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={PRESS_SPRING}
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label="Tactile sound"
            aria-keyshortcuts="M"
            title="Tactile sound (M)"
            data-cursor="SOUND"
            className="nav-btn w-9 px-0"
          >
            <IconSwap id={soundEnabled ? 'on' : 'off'}>
              {soundEnabled
                ? <Volume2 size={15} strokeWidth={1.75} aria-hidden="true" />
                : <VolumeX size={15} strokeWidth={1.75} aria-hidden="true" />}
            </IconSwap>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={PRESS_SPRING}
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-keyshortcuts="T"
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
            whileTap={{ scale: 0.9 }}
            transition={PRESS_SPRING}
            onClick={() => setMenuOpen(open => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label="Navigation menu"
            className="nav-btn w-9 px-0 md:hidden"
          >
            <IconSwap id={menuOpen ? 'close' : 'open'}>
              {menuOpen ? <X size={16} strokeWidth={1.75} aria-hidden="true" /> : <Menu size={16} strokeWidth={1.75} aria-hidden="true" />}
            </IconSwap>
          </motion.button>
        </div>
      </nav>

      {/* The menu is a solid sheet of paper: hero type must never bleed through it. It hangs from the
          bar's bottom edge and spans the full width, like a table of contents folding down. */}
      <AnimatePresence>
        {menuOpen && (
          <>
            {/* A flat scrim under the sheet (opacity only, no blur): it says "this is modal-ish" and a
                tap anywhere on it closes the menu. It starts below the bar so the bar stays crisp. */}
            <motion.div
              key="scrim"
              aria-hidden="true"
              onClick={() => setMenuOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="fixed inset-x-0 top-[var(--nav-height)] bottom-0 bg-[rgb(20_19_17/0.34)] md:hidden dark:bg-black/55"
            />
            <motion.div
              key="sheet"
              id="mobile-menu"
              data-lenis-prevent
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: EASE }}
              className="absolute inset-x-0 top-full max-h-[calc(100dvh-var(--nav-height))] overflow-y-auto overscroll-contain border-b border-hairline bg-paper md:hidden"
            >
              <motion.ul role="list" variants={menuList} initial="hidden" animate="show" className="mx-auto max-w-[84rem] px-5 pb-3 sm:px-8">
                {links.map(link => (
                  <motion.li key={link.id} variants={menuItem} className="border-t border-hairline first:border-t-0">
                    <a
                      href={`#${link.id}`}
                      aria-current={active === link.id ? 'location' : undefined}
                      onClick={event => navigate(event, link.id)}
                      className="flex items-baseline justify-between gap-4 py-4 font-serif text-[2.125rem] leading-none tracking-[-0.02em] text-ink aria-[current=location]:text-accent-fg"
                    >
                      {link.label}
                    </a>
                  </motion.li>
                ))}
              </motion.ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Scroll progress: a thin vermilion line riding the bar's bottom hairline */}
      <span
        ref={progressRef}
        aria-hidden="true"
        style={{ transform: 'scaleX(0)' }}
        className="pointer-events-none absolute inset-x-0 -bottom-px h-[2px] origin-left bg-accent will-change-transform"
      />
    </header>
  )
}
