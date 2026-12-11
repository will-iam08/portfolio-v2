import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { Check, TriangleAlert } from 'lucide-react'
import { films, profile, projects } from '@/data/portfolio'
import { usePreferences } from '@/hooks/usePreferences'
import { useSmoothScroll } from '@/hooks/useSmoothScroll'
import { CustomCursor } from '@/components/CustomCursor'
import { Navbar } from '@/components/Navbar'
import { Hero } from '@/components/Hero'
import { ScrollManifesto } from '@/components/ScrollManifesto'
import { ProjectsSection } from '@/components/ProjectsSection'
import { ProjectDrawer } from '@/components/ProjectDrawer'
import { TheatreSection } from '@/components/TheatreSection'
import { FilmModal } from '@/components/FilmModal'
import { AboutSection } from '@/components/AboutSection'
import { ContactFooter } from '@/components/ContactFooter'
import { CommandPalette } from '@/components/CommandPalette'
import { Modal } from '@/components/Modal'
import type { Film, Project } from '@/types/portfolio'

type Overlay =
  | { kind: 'drawer'; project: Project }
  | { kind: 'palette' }
  | { kind: 'ticket'; film: Film }

const EASE = [0.22, 1, 0.36, 1] as const
const motionTrack = projects.find(project => project.id === 'motion-track')
const shortcut = /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? '⌘K' : 'Ctrl+K'

const modalTitleId: Record<Overlay['kind'], string> = {
  drawer: 'project-drawer-title',
  palette: 'command-palette-title',
  ticket: 'film-modal-title',
}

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
function ShowcaseSkeleton() {
  return (
    <section
      id="showcase"
      tabIndex={-1}
      aria-busy="true"
      aria-label="MotionTrack 3D showcase"
      className="stage-skeleton relative isolate flex min-h-[100dvh] w-full items-center justify-center overflow-hidden"
    >
      <div aria-hidden="true" className="stage-skeleton__sheen absolute inset-0" />
      <p role="status" className="relative inline-flex items-center gap-3 font-serif text-xl text-muted italic">
        <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-accent" />
        Loading the 3D showcase…
      </p>
    </section>
  )
}

/** Renders nothing; runs `onReady` when the boundary it sits in finishes loading. */
function ReadyProbe({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  return null
}

export default function App() {
  const { theme, toggleTheme } = usePreferences()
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
  // The ticket keeps its dialog when you flip films: the overlay kind is unchanged, so only the
  // film swaps and the Modal is never remounted.
  const selectFilm = useCallback((film: Film) => {
    setOverlayClosing(false)
    setOverlay({ kind: 'ticket', film })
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

  const copied = copyStatus?.kind === 'copied'
  const copiedEmail = copied ? copyStatus.address : null

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-paper text-ink">
        <CustomCursor paused={overlayActive} />

        <a
          href="#main-content"
          className="skip-link fixed top-3 left-4 z-50 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper"
          onClick={event => {
            event.preventDefault()
            navigate('main-content')
          }}
        >
          Skip to main content
        </a>
        <Navbar
          theme={theme}
          shortcut={shortcut}
          onToggleTheme={switchTheme}
          onOpenPalette={openPalette}
          onNavigate={navigate}
        />

        <main id="main-content" tabIndex={-1}>
          <Hero
            copied={copiedEmail === profile.email}
            onCopyEmail={() => handleCopyEmail(profile.email)}
            onScrollDown={() => navigate('intro')}
          />
          <ScrollManifesto theme={theme} scrollTo={scrollTo} />
          <Suspense fallback={<ShowcaseSkeleton />}>
            <MotionTrackShowcase theme={theme} scrollTo={scrollTo} onOpenCaseStudy={openCaseStudy} paused={overlayActive} />
            <ReadyProbe onReady={realignAfterShowcase} />
          </Suspense>
          <ProjectsSection projects={projects} onSelectProject={selectProject} paused={overlay !== null} />
          <TheatreSection films={films} onSelectFilm={selectFilm} />
          <AboutSection />
        </main>

        <ContactFooter shortcut={shortcut} copiedEmail={copiedEmail} onCopyEmail={handleCopyEmail} />

        {overlay && (
          <Modal
            key={overlay.kind}
            kind={overlay.kind}
            titleId={modalTitleId[overlay.kind]}
            closing={overlayClosing}
            onClose={requestCloseOverlay}
            onExited={finishCloseOverlay}
          >
            {overlay.kind === 'drawer' && (
              <ProjectDrawer project={overlay.project} closing={overlayClosing} onClose={requestCloseOverlay} />
            )}
            {overlay.kind === 'ticket' && (
              <FilmModal
                film={overlay.film}
                films={films}
                closing={overlayClosing}
                onClose={requestCloseOverlay}
                onSelectFilm={selectFilm}
              />
            )}
            {overlay.kind === 'palette' && (
              <CommandPalette
                closing={overlayClosing}
                onClose={requestCloseOverlay}
                theme={theme}
                projects={projects}
                films={films}
                onSelectProject={selectProject}
                onSelectFilm={selectFilm}
                onNavigate={id => {
                  flushSync(closeOverlayImmediate)
                  navigate(id)
                }}
                onToggleTheme={switchTheme}
                onCopyEmail={handleCopyEmail}
              />
            )}
          </Modal>
        )}

        {/* Persistent live region: announced once, and the message text exists in exactly one place.
            The confirmation rises from below as a warm charcoal pill, like the Dynamic Island. */}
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
                    copied ? 'bg-[#d4a359]/20 text-[#d4a359]' : 'bg-[#d97757]/20 text-[#e28b6b]'
                  }`}
                  aria-hidden="true"
                >
                  {copied ? <Check size={14} strokeWidth={2.5} /> : <TriangleAlert size={14} strokeWidth={2.25} />}
                </motion.span>
                {copied && `Copied ${copyStatus.address}`}
                {copyStatus.kind === 'failed' && 'Copy failed. You can select the address in Contact.'}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  )
}
