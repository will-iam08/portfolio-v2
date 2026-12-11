import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { Check, TriangleAlert } from 'lucide-react'
import { films, profile, projects } from '@/data/portfolio'
import { usePreferences } from '@/hooks/usePreferences'
import { useSmoothScroll } from '@/hooks/useSmoothScroll'
import { useSound } from '@/hooks/useSound'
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

type ShowcaseAction = 'explode' | 'rep' | 'reset'
/** The nonce makes the same action twice in a row two commands, not one repeated state. */
type ShowcaseCommand = { nonce: number; action: ShowcaseAction }

/** What the Dynamic-Island pill says: a copy that worked, or one the browser refused. */
type Toast = { kind: 'copied' | 'failed'; message: string; address?: string }

const EASE = [0.22, 1, 0.36, 1] as const
const motionTrack = projects.find(project => project.id === 'motion-track')
const shortcut = /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? '⌘K' : 'Ctrl+K'

/** Keys 1 to 5 jump to a section, in the order the navigation lists them. */
const sectionKeys: Record<string, string> = {
  '1': 'showcase',
  '2': 'projects',
  '3': 'theatre',
  '4': 'about',
  '5': 'contact',
}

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

/**
 * Holds the confirmation pill in the browser's top layer for as long as it is mounted. A dialog is
 * in the top layer too, so a pill left in the page would sit under the dialog's backdrop: dimmed,
 * and half hidden by the sheet. A manual popover shown after the dialog stacks above it. Where
 * popovers are unsupported this is the same fixed layer as before.
 */
function ToastLayer({ children }: { children: ReactNode }) {
  const raise = useCallback((node: HTMLDivElement | null) => {
    if (!node || typeof node.showPopover !== 'function' || node.matches(':popover-open')) return
    try {
      node.showPopover()
    } catch {
      /* not connected yet; the plain fixed layer still shows it */
    }
  }, [])
  return <div ref={raise} popover="manual" className="toast-layer">{children}</div>
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const previous = document.activeElement
    const field = document.createElement('textarea')
    field.value = text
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
      className="stage-skeleton relative isolate flex min-h-[100svh] w-full items-center justify-center overflow-hidden"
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
  const { soundEnabled, toggleSound, playSound } = useSound()
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [overlayClosing, setOverlayClosing] = useState(false)
  const overlayRef = useRef<Overlay | null>(overlay)
  const overlayClosingRef = useRef(overlayClosing)
  const overlayActive = overlay !== null && !overlayClosing
  const scrollTo = useSmoothScroll(overlayActive)
  const [toast, setToast] = useState<Toast | null>(null)
  const [showcaseCommand, setShowcaseCommand] = useState<ShowcaseCommand | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
  const arrivalFrame = useRef(0)
  const commandNonce = useRef(0)
  /** An element to hand focus to once the sheet that is closing has gone, instead of back to its opener. */
  const focusAfterClose = useRef<string | null>(null)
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

  useEffect(() => () => {
    window.clearTimeout(toastTimer.current)
    cancelAnimationFrame(arrivalFrame.current)
  }, [])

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
    const next = theme === 'dark' ? 'light' : 'dark'
    root.classList.add('theme-switching')
    toggleTheme()
    // Lights down for the dark theme, lights up for the light one.
    playSound(next === 'dark' ? 'toggleOff' : 'toggleOn')
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')))
  }, [theme, toggleTheme, playSound])

  // The cue belongs on the audible side of the switch: before sound goes off, after it comes on.
  const handleToggleSound = useCallback(() => {
    if (soundEnabled) playSound('toggleOff')
    toggleSound()
    if (!soundEnabled) playSound('toggleOn')
  }, [soundEnabled, toggleSound, playSound])

  const showToast = useCallback((next: Toast, duration: number) => {
    setToast(next)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), duration)
  }, [])

  /** Copies anything and says so in the pill. Resolves whether the browser allowed it. */
  const copyText = useCallback(async (
    text: string,
    message: string,
    options?: { address?: string; failure?: string },
  ) => {
    const ok = await copyToClipboard(text)
    showToast(
      ok
        ? { kind: 'copied', message, address: options?.address }
        : { kind: 'failed', message: options?.failure ?? 'Copy failed. Select the text and copy it yourself.' },
      ok ? 2400 : 4200,
    )
    return ok
  }, [showToast])

  const handleCopyEmail = useCallback((address: string = profile.email) => (
    copyText(address, `Copied ${address}`, { address, failure: 'Copy failed. You can select the address in Contact.' })
  ), [copyText])

  const navigate = useCallback((id: string, options?: { focus?: boolean }) => {
    const target = document.getElementById(id)
    if (!target) return
    if (window.location.hash !== `#${id}`) window.history.pushState(null, '', `#${id}`)
    if (options?.focus !== false) target.focus({ preventScroll: true })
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

  // A sheet that closes hands focus back to whatever opened it. When it closed in order to take the
  // visitor somewhere else, focus belongs at the destination instead, and only once the sheet is gone.
  useEffect(() => {
    if (overlay !== null || !focusAfterClose.current) return
    const id = focusAfterClose.current
    focusAfterClose.current = null
    document.getElementById(id)?.focus({ preventScroll: true })
  }, [overlay])

  /**
   * Takes the visitor to the MotionTrack chapter and runs `action` on its workbench. The palette
   * is a switchboard and goes at once; a case study slides away while the page travels behind it.
   * The action waits until the chapter has actually arrived, so the exploded view happens on
   * screen rather than during the scroll.
   */
  const jumpToShowcase = useCallback((action: ShowcaseAction) => {
    const current = overlayRef.current
    let focus = true
    if (current?.kind === 'palette') {
      flushSync(closeOverlayImmediate)
    } else if (current) {
      focus = false
      focusAfterClose.current = 'showcase'
      // Releases the scroll lock now: the page can move while the sheet is still leaving.
      flushSync(() => setOverlayClosing(true))
    }
    navigate('showcase', { focus })

    cancelAnimationFrame(arrivalFrame.current)
    const started = performance.now()
    const watch = () => {
      const top = document.getElementById('showcase')?.getBoundingClientRect().top ?? 0
      if (Math.abs(top) <= 48 || performance.now() - started > 2400) {
        commandNonce.current += 1
        setShowcaseCommand({ nonce: commandNonce.current, action })
      } else {
        arrivalFrame.current = requestAnimationFrame(watch)
      }
    }
    arrivalFrame.current = requestAnimationFrame(watch)
  }, [closeOverlayImmediate, navigate])

  const jumpTo3D = useCallback(() => jumpToShowcase('explode'), [jumpToShowcase])

  // Single-key shortcuts. They never fire over a dialog, with a modifier held, while typing, or when
  // something else on the page has already claimed the key.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat) return
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      if (overlayRef.current) return
      const { target } = event
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return

      const key = event.key.toLowerCase()
      if (key === 't') {
        event.preventDefault()
        switchTheme()
      } else if (key === 'm') {
        event.preventDefault()
        handleToggleSound()
      } else if (sectionKeys[key]) {
        event.preventDefault()
        navigate(sectionKeys[key])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [switchTheme, handleToggleSound, navigate])

  const copied = toast?.kind === 'copied'
  const copiedEmail = copied ? (toast.address ?? null) : null

  return (
    <MotionConfig reducedMotion="user">
      <div className="page-shell relative isolate min-h-screen text-ink">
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
          soundEnabled={soundEnabled}
          onToggleTheme={switchTheme}
          onToggleSound={handleToggleSound}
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
            <MotionTrackShowcase
              theme={theme}
              scrollTo={scrollTo}
              onOpenCaseStudy={openCaseStudy}
              paused={overlayActive}
              onSound={playSound}
              externalCommand={showcaseCommand}
            />
            <ReadyProbe onReady={realignAfterShowcase} />
          </Suspense>
          <ProjectsSection
            projects={projects}
            onSelectProject={selectProject}
            onJumpTo3D={jumpTo3D}
            paused={overlay !== null}
          />
          <TheatreSection films={films} onSelectFilm={selectFilm} onSound={playSound} />
          <AboutSection
            projects={projects}
            onSelectProject={selectProject}
            onSound={playSound}
            onNavigate={navigate}
          />
        </main>

        <ContactFooter
          shortcut={shortcut}
          copiedEmail={copiedEmail}
          onCopyEmail={handleCopyEmail}
          onCopyText={copyText}
        />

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
              <ProjectDrawer
                project={overlay.project}
                projects={projects}
                closing={overlayClosing}
                onClose={requestCloseOverlay}
                onSelectProject={selectProject}
                onJumpTo3D={jumpTo3D}
                onSound={playSound}
              />
            )}
            {overlay.kind === 'ticket' && (
              <FilmModal
                film={overlay.film}
                films={films}
                closing={overlayClosing}
                onClose={requestCloseOverlay}
                onSelectFilm={selectFilm}
                onSound={playSound}
                onCopyQuote={copyText}
              />
            )}
            {overlay.kind === 'palette' && (
              <CommandPalette
                closing={overlayClosing}
                onClose={requestCloseOverlay}
                theme={theme}
                soundEnabled={soundEnabled}
                projects={projects}
                films={films}
                onSelectProject={selectProject}
                onSelectFilm={selectFilm}
                onNavigate={id => {
                  flushSync(closeOverlayImmediate)
                  navigate(id)
                }}
                onToggleTheme={switchTheme}
                onToggleSound={handleToggleSound}
                onTriggerShowcase={jumpToShowcase}
                onCopyEmail={handleCopyEmail}
              />
            )}
          </Modal>
        )}

        {/* Persistent live region: announced once, and the message text is read from exactly one
            place (the pill below is for eyes). Its words go in while a dialog is closed; inside a
            dialog the page is inert, so each dialog announces its own copies. */}
        <p role="status" className="sr-only">{toast?.message}</p>

        {/* The confirmation rises from below as a warm charcoal pill, like the Dynamic Island. */}
        <AnimatePresence>
          {toast && (
            <ToastLayer key={`${toast.kind}-${toast.message}`}>
              <motion.div
                aria-hidden="true"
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
                >
                  {copied ? <Check size={14} strokeWidth={2.5} /> : <TriangleAlert size={14} strokeWidth={2.25} />}
                </motion.span>
                {toast.message}
              </motion.div>
            </ToastLayer>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}
