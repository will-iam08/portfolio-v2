import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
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

function useActiveSection() {
  const [active, setActive] = useState<string | undefined>()

  useEffect(() => {
    const sections = links.map(({ id }) => document.getElementById(id)!).reverse()
    let frame = 0
    function read() {
      frame = 0
      const line = Math.max(80, window.innerHeight * 0.36)
      const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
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

const iconButton = 'inline-flex h-9 items-center justify-center rounded-md border border-hairline px-2.5 text-xs font-medium text-muted hover:border-ink/30 hover:text-ink'

export function Navbar({
  theme, locale, shortcut, onToggleTheme, onToggleLocale, onOpenPalette, onNavigate,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const active = useActiveSection()
  const zh = locale === 'zh'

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
      className="sticky top-0 z-40 border-b border-hairline bg-paper/95 backdrop-blur-md"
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
      <nav
        aria-label={zh ? '主导航' : 'Primary'}
        className="relative mx-auto flex h-[var(--nav-height)] max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8"
      >
        <a href="#top" onClick={event => navigate(event, 'top')} className="group flex items-baseline gap-2.5">
          <span className="text-[15px] font-semibold tracking-tight text-ink">William Li</span>
          <span className="hidden font-mono text-[11px] text-muted group-hover:text-accent-fg lg:inline">
            {zh ? '滑铁卢 · 计算机工程' : 'CE // UW'}
          </span>
          <span className="sr-only">{zh ? '，回到顶部' : ', back to top'}</span>
        </a>

        <div className="flex items-center gap-1 sm:gap-2">
          <ul role="list" className="mr-2 hidden items-center gap-1 md:flex">
            {links.map(link => (
              <li key={link.id}>
                <a
                  href={`#${link.id}`}
                  aria-current={active === link.id ? 'location' : undefined}
                  onClick={event => navigate(event, link.id)}
                  className="relative inline-flex h-9 items-center px-3 text-sm text-muted hover:text-ink aria-[current=location]:text-ink"
                >
                  {link[locale]}
                  {active === link.id && <span className="absolute inset-x-3 -bottom-[10px] h-px bg-accent" aria-hidden="true" />}
                </a>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={event => {
              event.currentTarget.focus({ preventScroll: true })
              setMenuOpen(false)
              onOpenPalette()
            }}
            aria-haspopup="dialog"
            aria-keyshortcuts="Meta+K Control+K"
            className={`${iconButton} whitespace-nowrap font-mono`}
          >
            <Search size={15} aria-hidden="true" className="md:hidden" />
            <span className="hidden md:inline">{shortcut}</span>
            <span className="sr-only">{zh ? '打开命令面板' : 'Open command palette'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLocale}
            aria-label={zh ? 'EN / 中文，切换到英语' : 'EN / 中文, switch to Simplified Chinese'}
            className={`${iconButton} gap-1.5 whitespace-nowrap`}
          >
            <span lang="en" className={zh ? 'text-muted' : 'text-ink'}>EN</span>
            <span aria-hidden="true">/</span>
            <span lang="zh-CN" className={zh ? 'text-ink' : 'text-muted'}>中文</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark'
              ? (zh ? '切换到浅色模式' : 'Switch to light mode')
              : (zh ? '切换到深色模式' : 'Switch to dark mode')}
            className={`${iconButton} w-9 px-0`}
          >
            {theme === 'dark'
              ? <Sun size={15} strokeWidth={1.75} aria-hidden="true" />
              : <Moon size={15} strokeWidth={1.75} aria-hidden="true" />}
          </button>

          <button
            ref={menuButton}
            type="button"
            onClick={() => setMenuOpen(open => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={zh ? '导航菜单' : 'Navigation menu'}
            className={`${iconButton} w-9 px-0 md:hidden`}
          >
            {menuOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
          </button>
        </div>

        <div
          id="mobile-menu"
          hidden={!menuOpen}
          data-lenis-prevent
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-var(--nav-height))] overflow-y-auto overscroll-contain border-b border-hairline bg-paper md:hidden"
        >
          <ul role="list" className="px-5 py-2 sm:px-8">
            {links.map(link => (
              <li key={link.id} className="border-b border-hairline last:border-b-0">
                <a
                  href={`#${link.id}`}
                  aria-current={active === link.id ? 'location' : undefined}
                  onClick={event => navigate(event, link.id)}
                  className="block py-3.5 text-base text-ink aria-[current=location]:text-accent-fg"
                >
                  {link[locale]}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </header>
  )
}
