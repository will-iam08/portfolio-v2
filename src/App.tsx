import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { Check, TriangleAlert } from 'lucide-react'
import { profile, projects } from '@/data/portfolio'
import { usePreferences } from '@/hooks/usePreferences'
import { useSmoothScroll } from '@/hooks/useSmoothScroll'
import { Navbar } from '@/components/Navbar'
import { Hero } from '@/components/Hero'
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

// The full-screen 3D chapter is the heaviest thing below the fold. It loads as its own chunk,
// is fetched shortly after first paint, and is usually ready long before anyone scrolls to it.
const loadShowcase = () =>
  import('@/components/three/MotionTrackShowcase').then(module => ({ default: module.MotionTrackShowcase }))
const MotionTrackShowcase = lazy(loadShowcase)

async function copyEmail(address: string) {
  try {
    await navigator.clipboard.writeText(address)
    return true
  } catch {
    const previous = document.activeElement
    const field = document.createElement('textarea')
    field.value = address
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

/**
 * Holds the showcase's place at the same full-screen size while its chunk loads, so the page
 * below never lurches. It keeps the section id, so nav links and #showcase links land correctly
 * even before the real chapter exists.
 */
function ShowcaseSkeleton({ zh }: { zh: boolean }) {
  return (
    <section
      id="showcase"
      tabIndex={-1}
      aria-busy="true"
      aria-label={zh ? 'MotionTrack 三维展示' : 'MotionTrack 3D showcase'}
      className="stage-skeleton relative isolate flex min-h-[100dvh] w-full items-center justify-center overflow-hidden"
    >
      <div aria-hidden="true" className="stage-skeleton__sheen absolute inset-0" />
      <div role="status" className="glass relative inline-flex items-center gap-3 rounded-full px-5 py-2.5 text-[13px] font-medium text-muted">
        <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-accent" />
        {zh ? '正在加载三维展示…' : 'Loading 3D showcase…'}
      </div>
    </section>
  )
}

/** Renders nothing; runs `onReady` when the boundary it sits in finishes loading. */
function ReadyProbe({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  return null
}

export default function App() {
  const { theme, toggleTheme, locale, toggleLocale } = usePreferences()
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [overlayClosing, setOverlayClosing] = useState(false)
  const overlayRef = useRef<Overlay | null>(overlay)
  const overlayClosingRef = useRef(overlayClosing)
  const overlayActive = overlay !== null && !overlayClosing
  const scrollTo = useSmoothScroll(overlayActive)
  const [copyStatus, setCopyStatus] = useState<{ kind: 'copied' | 'failed'; address: string } | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
  const visitorScrolled = useRef(false)

  useLayoutEffect(() => {
    overlayRef.current = overlay
    overlayClosingRef.current = overlayClosing
  }, [overlay, overlayClosing])

  const alignToHash = useCallback(() => {
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])

  useLayoutEffect(alignToHash, [alignToHash])

  // A deep link (#projects) is aligned while the showcase is still a placeholder. When the real
  // chapter mounts it can be taller, so align once more, unless the visitor has already moved.
  const realignAfterShowcase = useCallback(() => {
    if (!visitorScrolled.current) alignToHash()
  }, [alignToHash])

  useEffect(() => {
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
    const mark = () => { visitorScrolled.current = true }
    events.forEach(name => window.addEventListener(name, mark, { once: true, passive: true }))
    const preload = window.setTimeout(() => { void loadShowcase() }, 400)
    return () => {
      events.forEach(name => window.removeEventListener(name, mark))
      window.clearTimeout(preload)
    }
  }, [])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  useEffect(() => {
    function openCommands(event: KeyboardEvent) {
      if (event.isComposing || event.altKey || event.shiftKey) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (!event.repeat) {
          if (overlayRef.current?.kind === 'palette' && !overlayClosingRef.current) {
            setOverlayClosing(true)
          } else {
            setOverlayClosing(false)
            setOverlay({ kind: 'palette' })
          }
        }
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

  const handleCopyEmail = useCallback(async (address: string = profile.email) => {
    const ok = await copyEmail(address)
    setCopyStatus({ kind: ok ? 'copied' : 'failed', address })
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setCopyStatus(null), ok ? 2400 : 4200)
  }, [])

  const navigate = useCallback((id: string) => {
    const target = document.getElementById(id)
    if (!target) return
    if (window.location.hash !== `#${id}`) window.history.pushState(null, '', `#${id}`)
    target.focus({ preventScroll: true })
    scrollTo(id === 'top' ? 0 : target)
  }, [scrollTo])

  const selectProject = useCallback((project: Project) => {
    setOverlayClosing(false)
    setOverlay({ kind: 'drawer', project })
  }, [])
  const openPalette = useCallback(() => {
    setOverlayClosing(false)
    setOverlay({ kind: 'palette' })
  }, [])
  const requestCloseOverlay = useCallback(() => {
    if (overlayRef.current) setOverlayClosing(true)
  }, [])
  const finishCloseOverlay = useCallback(() => {
    setOverlayClosing(false)
    setOverlay(null)
  }, [])
  const closeOverlayImmediate = useCallback(() => {
    setOverlayClosing(false)
    setOverlay(null)
  }, [])
  const openCaseStudy = useCallback(() => {
    if (motionTrack) selectProject(motionTrack)
  }, [selectProject])

  const zh = locale === 'zh'
  const copied = copyStatus?.kind === 'copied'
  const copiedEmail = copied ? copyStatus.address : null

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-paper text-ink">
        <a
          href="#main-content"
          className="skip-link glass fixed top-3 left-4 z-50 rounded-full px-5 py-2.5 text-sm font-medium text-ink"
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
          onOpenPalette={openPalette}
          onNavigate={navigate}
        />

        <main id="main-content" tabIndex={-1}>
          <Hero theme={theme} locale={locale} copied={copiedEmail === profile.email} onCopyEmail={() => handleCopyEmail(profile.email)} paused={overlayActive} />
          <Suspense fallback={<ShowcaseSkeleton zh={zh} />}>
            <MotionTrackShowcase theme={theme} locale={locale} scrollTo={scrollTo} onOpenCaseStudy={openCaseStudy} paused={overlayActive} />
            <ReadyProbe onReady={realignAfterShowcase} />
          </Suspense>
          <ProjectsSection
            locale={locale}
            projects={projects}
            onSelectProject={selectProject}
            paused={overlay !== null}
          />
          <AboutSection locale={locale} />
        </main>

        <ContactFooter locale={locale} shortcut={shortcut} copiedEmail={copiedEmail} onCopyEmail={handleCopyEmail} />

        {overlay && (
          <Modal
            key={overlay.kind}
            kind={overlay.kind}
            titleId={overlay.kind === 'drawer' ? 'project-drawer-title' : 'command-palette-title'}
            closing={overlayClosing}
            onClose={requestCloseOverlay}
            onExited={finishCloseOverlay}
          >
            {overlay.kind === 'drawer' ? (
              <ProjectDrawer project={overlay.project} locale={locale} closing={overlayClosing} onClose={requestCloseOverlay} />
            ) : (
              <CommandPalette
                closing={overlayClosing}
                onClose={requestCloseOverlay}
                locale={locale}
                theme={theme}
                projects={projects}
                onSelectProject={selectProject}
                onNavigate={id => {
                  flushSync(closeOverlayImmediate)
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
            The confirmation rises from below as a near-black glass pill, like the Dynamic Island. */}
        <div
          role="status"
          className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]"
        >
          <AnimatePresence>
            {copyStatus && (
              <motion.div
                key={`${copyStatus.kind}-${copyStatus.address}`}
                initial={{ y: 30, scale: 0.72 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.86, transition: { duration: 0.2, ease: EASE } }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                className="island inline-flex max-w-full items-center gap-2.5 rounded-full py-2 pr-5 pl-2 text-[13px] font-medium"
              >
                <motion.span
                  initial={{ scale: 0.3, rotate: -40 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 22, delay: 0.08 }}
                  className={`grid size-6 shrink-0 place-items-center rounded-full ${
                    copied ? 'bg-cyan-400/20 text-cyan-300' : 'bg-amber-400/20 text-amber-300'
                  }`}
                  aria-hidden="true"
                >
                  {copied ? <Check size={14} strokeWidth={2.5} /> : <TriangleAlert size={14} strokeWidth={2.25} />}
                </motion.span>
                {copied && (zh ? `已复制 ${copyStatus.address}` : `Copied ${copyStatus.address}`)}
                {copyStatus.kind === 'failed' && (zh ? '复制失败。可在联系方式中选择邮箱地址。' : 'Copy failed. You can select the address in Contact.')}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  )
}
