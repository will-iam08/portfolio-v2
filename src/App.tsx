import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { Check } from 'lucide-react'
import { profile, projects } from '@/data/portfolio'
import { usePreferences } from '@/hooks/usePreferences'
import { useSmoothScroll } from '@/hooks/useSmoothScroll'
import { Navbar } from '@/components/Navbar'
import { Hero } from '@/components/Hero'
import { MotionTrackShowcase } from '@/components/three/MotionTrackShowcase'
import { ProjectsSection } from '@/components/ProjectsSection'
import { ProjectDrawer } from '@/components/ProjectDrawer'
import { AboutSection } from '@/components/AboutSection'
import { ContactFooter } from '@/components/ContactFooter'
import { CommandPalette } from '@/components/CommandPalette'
import { Modal } from '@/components/Modal'
import type { Project } from '@/types/portfolio'

type Overlay = { kind: 'palette' } | { kind: 'drawer'; project: Project }

const EASE = [0.22, 1, 0.36, 1] as const
const motionTrack = projects.find(project => project.id === 'motion-track')
const shortcut = /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? '⌘K' : 'Ctrl+K'

async function copyEmail() {
  try {
    await navigator.clipboard.writeText(profile.email)
    return true
  } catch {
    const previous = document.activeElement
    const field = document.createElement('textarea')
    field.value = profile.email
    field.readOnly = true
    field.style.cssText = 'position:fixed;opacity:0'
    const container = document.querySelector('dialog[open]') ?? document.body
    container.append(field)
    field.select()
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      field.remove()
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }
}

export default function App() {
  const { theme, toggleTheme, locale, toggleLocale } = usePreferences()
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const scrollTo = useSmoothScroll(overlay !== null)
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  useLayoutEffect(() => {
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  useEffect(() => {
    function openCommands(event: KeyboardEvent) {
      if (event.isComposing || event.altKey || event.shiftKey) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (!event.repeat) setOverlay(current => current?.kind === 'palette' ? null : { kind: 'palette' })
      }
    }
    window.addEventListener('keydown', openCommands)
    return () => window.removeEventListener('keydown', openCommands)
  }, [])

  // A theme change is instant everywhere. Surfaces carry colour transitions for hover, and if they
  // also faded on a theme switch they would lag behind text (which flips at once), flashing
  // unreadable mid-tones. The class pauses all transitions until the new theme has painted.
  const switchTheme = useCallback(() => {
    const root = document.documentElement
    root.classList.add('theme-switching')
    toggleTheme()
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')))
  }, [toggleTheme])

  const handleCopyEmail = useCallback(async () => {
    const copied = await copyEmail()
    setCopyStatus(copied ? 'copied' : 'failed')
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setCopyStatus(null), copied ? 2400 : 4200)
  }, [])

  const navigate = useCallback((id: string) => {
    const target = document.getElementById(id)
    if (!target) return
    if (window.location.hash !== `#${id}`) window.history.pushState(null, '', `#${id}`)
    target.focus({ preventScroll: true })
    scrollTo(id === 'top' ? 0 : target)
  }, [scrollTo])

  const selectProject = useCallback((project: Project) => setOverlay({ kind: 'drawer', project }), [])
  const closeOverlay = useCallback(() => setOverlay(null), [])
  const openCaseStudy = useCallback(() => {
    if (motionTrack) selectProject(motionTrack)
  }, [selectProject])

  const zh = locale === 'zh'
  const copied = copyStatus === 'copied'

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-paper text-ink">
        <a
          href="#main-content"
          className="skip-link fixed left-4 top-2 z-50 rounded-md bg-ink px-4 py-2 text-paper"
          onClick={event => {
            event.preventDefault()
            navigate('main-content')
          }}
        >
          {zh ? '跳到主要内容' : 'Skip to main content'}
        </a>
        <Navbar
          theme={theme}
          locale={locale}
          shortcut={shortcut}
          onToggleTheme={switchTheme}
          onToggleLocale={toggleLocale}
          onOpenPalette={() => setOverlay({ kind: 'palette' })}
          onNavigate={navigate}
        />

        <main id="main-content" tabIndex={-1}>
          <Hero theme={theme} locale={locale} copied={copied} onCopyEmail={handleCopyEmail} />
          <MotionTrackShowcase theme={theme} locale={locale} scrollTo={scrollTo} onOpenCaseStudy={openCaseStudy} />
          <ProjectsSection locale={locale} projects={projects} onSelectProject={selectProject} />
          <AboutSection locale={locale} />
        </main>

        <ContactFooter locale={locale} shortcut={shortcut} copied={copied} onCopyEmail={handleCopyEmail} />

        {overlay && (
          <Modal
            kind={overlay.kind}
            titleId={overlay.kind === 'drawer' ? 'project-drawer-title' : 'command-palette-title'}
            onClose={closeOverlay}
          >
            {overlay.kind === 'drawer' ? (
              <ProjectDrawer project={overlay.project} locale={locale} onClose={closeOverlay} />
            ) : (
              <CommandPalette
                onClose={closeOverlay}
                locale={locale}
                theme={theme}
                projects={projects}
                onSelectProject={selectProject}
                onNavigate={id => {
                  flushSync(closeOverlay)
                  navigate(id)
                }}
                onToggleTheme={switchTheme}
                onToggleLocale={toggleLocale}
                onCopyEmail={handleCopyEmail}
              />
            )}
          </Modal>
        )}

        {/* Persistent live region: announced once, and the message text exists in exactly one place.
            The toast slides and settles (transform only), so it is never caught half-faded. */}
        <div role="status" className="pointer-events-none fixed bottom-6 right-6 z-50 max-w-[calc(100%-3rem)]">
          <AnimatePresence>
            {copyStatus && (
              <motion.div
                key={copyStatus}
                initial={{ y: 18, scale: 0.96 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, transition: { duration: 0.18, ease: EASE } }}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="inline-flex items-center gap-2 rounded-md border border-hairline bg-elevated px-4 py-2.5 font-mono text-meta text-ink shadow-lg"
              >
                {copied && (
                  <motion.span
                    initial={{ scale: 0.4 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 26, delay: 0.06 }}
                    className="inline-flex shrink-0 text-accent-fg"
                    aria-hidden="true"
                  >
                    <Check size={14} />
                  </motion.span>
                )}
                {copied && (zh ? '邮箱地址已复制' : 'Email address copied')}
                {copyStatus === 'failed' && (zh ? '复制失败。可在联系方式中选择邮箱地址。' : 'Copy failed. You can select the address in Contact.')}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  )
}
