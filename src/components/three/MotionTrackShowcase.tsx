import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { exercisePresets, hardwareSpecs, showcaseBeats } from '../../data/portfolio'
import type { ExerciseId, HardwarePartId, SoundCue, Theme } from '../../types/portfolio'
import type { createMotionTrackScene } from './motionTrackModel'

type MotionTrackShowcaseProps = {
  theme: Theme
  scrollTo: (top: number) => void
  onOpenCaseStudy: () => void
  paused?: boolean
  onSound?: (cue: SoundCue) => void
  externalCommand?: { nonce: number; action: 'explode' | 'rep' | 'reset' } | null
}

type Workbench = { explode: 0 | 1 | null; part: HardwarePartId }
type TouchPoint = { x: number; y: number }
const initialWorkbench: Workbench = { explode: null, part: 'all' }
const minZoom = 0.85
const maxZoom = 2.4
const zoomStep = 0.2
const panel = 'border border-[var(--hairline)] bg-[var(--elevated)]'
const pressed = 'aria-pressed:bg-[var(--ink)] aria-pressed:text-[var(--paper)]'
const hardwareButton = `inline-flex min-h-9 items-center justify-center font-mono text-[11px] font-medium whitespace-nowrap text-[color-mix(in_srgb,var(--ink)_82%,var(--muted))] hover:bg-[color-mix(in_srgb,var(--ink)_9%,transparent)] hover:text-[var(--ink)] disabled:cursor-default disabled:opacity-50 ${pressed}`
const workbenchButton = `${hardwareButton} px-2 sm:px-2.5`
const zoomButton = `${hardwareButton} w-7 sm:w-8`

const chapters = [
  { label: 'Wearable', start: 0, still: 0.133 },
  { label: 'Hardware', start: 0.25, still: 0.455 },
  { label: 'Firmware', start: 0.55, still: 0.674 },
  { label: 'Sync', start: 0.80, still: 0.923 },
] as const

function smoothstep(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

function runway(section: HTMLElement, stage: HTMLElement) {
  return Math.max(1, section.offsetHeight - stage.offsetHeight)
}

function pinchSpan(touches: Map<number, TouchPoint>) {
  const [first, second] = touches.values()
  return Math.max(1, Math.hypot(first.x - second.x, first.y - second.y))
}

type StageNodes = {
  progressBar: HTMLElement | null
  scrollHints: HTMLElement[]
  chapters: HTMLElement[][]
}

function getStageNodes(stage: HTMLElement): StageNodes {
  return {
    progressBar: stage.querySelector<HTMLElement>('[data-story-progress]'),
    scrollHints: Array.from(stage.querySelectorAll<HTMLElement>('[data-scroll-hint]')),
    chapters: chapters.map((_, index) => Array.from(stage.querySelectorAll<HTMLElement>(`[data-chapter-index="${index}"]`))),
  }
}

function paintStage(nodes: StageNodes, progress: number, active: number, moving: boolean, reduced: boolean) {
  if (nodes.progressBar) {
    nodes.progressBar.style.transform = `scaleY(${progress.toFixed(4)})`
  }
  const hintOpacity = reduced ? '0' : (1 - smoothstep(0.025, 0.13, progress)).toFixed(3)
  for (const hint of nodes.scrollHints) hint.style.opacity = hintOpacity

  chapters.forEach((chapter, index) => {
    const next = chapters[index + 1]
    const enter = index ? smoothstep(chapter.start - 0.028, chapter.start + 0.028, progress) : 1
    const exit = next ? smoothstep(next.start - 0.028, next.start + 0.028, progress) : 0
    const opacity = moving ? enter * (1 - exit) : Number(index === active)
    const offset = moving ? (1 - enter - exit) * 19 : 0
    const opacityStr = opacity <= 0.002 ? '0' : opacity >= 0.998 ? '1' : opacity.toFixed(3)
    const transformStr = `translate3d(0, ${offset.toFixed(2)}px, 0)`
    for (const el of nodes.chapters[index]) {
      el.style.opacity = opacityStr
      el.style.transform = transformStr
    }
  })
}

function initialChapterStyle(index: number) {
  return {
    opacity: index === 0 ? 1 : 0,
    transform: 'translate3d(0, 0px, 0)',
  }
}

export function MotionTrackShowcase({
  theme, scrollTo, onOpenCaseStudy, paused = false, onSound, externalCommand,
}: MotionTrackShowcaseProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const framingRef = useRef<HTMLDivElement>(null)
  const calloutRef = useRef<HTMLDivElement>(null)
  const calloutStemRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<ReturnType<typeof createMotionTrackScene> | null>(null)
  const latestTheme = useRef(theme)
  const visibleRef = useRef(false)
  const pausedRef = useRef(paused)
  const activeRef = useRef(0)
  const retainChapter = useRef(false)
  const dragRef = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const touchPointers = useRef(new Map<number, TouchPoint>())
  const pinchDistance = useRef(0)
  const orbitOffset = useRef({ yaw: 0, pitch: 0 })
  const latestZoom = useRef(1)
  const pendingRep = useRef(false)
  const lastCommand = useRef<number | undefined>(undefined)
  const explodeButtonRef = useRef<HTMLButtonElement>(null)
  const [activeBeat, setActiveBeat] = useState(0)
  const [view, setView] = useState<'poster' | 'scene' | 'static'>('poster')
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [workbench, setWorkbench] = useState(initialWorkbench)
  const latestWorkbench = useRef(workbench)
  const [dragging, setDragging] = useState(false)
  const [hasOrbit, setHasOrbit] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [reps, setReps] = useState(8)
  const [exercise, setExercise] = useState<ExerciseId>('curls')
  const latestExercise = useRef<ExerciseId>('curls')
  const [bpm, setBpm] = useState(76)
  const dark = theme === 'dark'
  const activeExercise = exercisePresets.find(({ id }) => id === exercise) ?? exercisePresets[0]
  const selectedIndex = hardwareSpecs.findIndex(({ id }) => id === workbench.part)
  const selectedSpec = selectedIndex >= 0 ? hardwareSpecs[selectedIndex] : undefined
  const selectedCode = selectedIndex >= 0 ? String(selectedIndex + 1).padStart(2, '0') : ''
  const exploded = (workbench.part !== 'all' && workbench.part !== 'phone')
    || (workbench.explode === null ? activeBeat === 1 : workbench.explode === 1)
  const canReset = hasOrbit || workbench.explode !== null || workbench.part !== 'all' || Math.abs(zoom - 1) > 0.02
  const commandNonce = externalCommand?.nonce
  const commandAction = externalCommand?.action

  const updateZoom = useCallback((value: number) => {
    const next = Math.max(minZoom, Math.min(maxZoom, value))
    if (next === latestZoom.current) return
    latestZoom.current = next
    sceneRef.current?.setZoom(next)
    setZoom(next)
  }, [])

  useLayoutEffect(() => {
    latestTheme.current = theme
    sceneRef.current?.setTheme(theme)
  }, [theme])

  useLayoutEffect(() => {
    pausedRef.current = paused
    sceneRef.current?.setActive(visibleRef.current && !document.hidden && !paused)
  }, [paused])

  useLayoutEffect(() => {
    latestWorkbench.current = workbench
    sceneRef.current?.setExplodeOverride(workbench.explode)
    sceneRef.current?.setFocusedPart(workbench.part)
  }, [workbench])

  useLayoutEffect(() => {
    if (!retainChapter.current) return
    retainChapter.current = false
    const section = sectionRef.current!
    const stage = stageRef.current!
    const start = window.scrollY + section.getBoundingClientRect().top
    const top = reduced ? start : start + runway(section, stage) * chapters[activeRef.current].still
    window.scrollTo({ top, behavior: 'instant' })
  }, [reduced])

  useEffect(() => {
    const section = sectionRef.current!
    const stage = stageRef.current!
    const container = canvasRef.current!
    const framing = framingRef.current!
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const stageNodes = getStageNodes(stage)
    let span = runway(section, stage)
    let frame = 0
    let settle = 0
    let visible = false
    let progress = 0
    let lastPaintedProgress = -1
    let lastPaintedActive = -1
    let lastPaintedManual = false
    let disposed = false
    let unavailable = false
    let factory: typeof createMotionTrackScene | undefined
    let requested = false

    function readScroll() {
      frame = 0
      if (!visible) return
      const manual = motion.matches
      progress = manual
        ? chapters[activeRef.current].still
        : Math.max(0, Math.min(1, -section.getBoundingClientRect().top / span))
      const index = manual ? activeRef.current : chapters.reduce(
        (current, chapter, next) => progress >= chapter.start ? next : current, 0,
      )
      if (activeRef.current !== index) {
        activeRef.current = index
        setActiveBeat(index)
      }
      if (
        Math.abs(progress - lastPaintedProgress) >= 0.0002
        || activeRef.current !== lastPaintedActive
        || manual !== lastPaintedManual
      ) {
        lastPaintedProgress = progress
        lastPaintedActive = activeRef.current
        lastPaintedManual = manual
        paintStage(stageNodes, progress, index, !manual, manual)
        window.clearTimeout(settle)
        // Bring the selected caption to full contrast when a reader stops in a crossfade.
        if (!manual && chapters.some(chapter => Math.abs(progress - chapter.start) < 0.028 && chapter.start > 0)) {
          settle = window.setTimeout(() => paintStage(stageNodes, progress, index, false, false), 160)
        }
      }
      sceneRef.current?.setProgress(progress)
    }

    function scheduleScroll() {
      if (visible && !frame) frame = requestAnimationFrame(readScroll)
    }

    function releaseScene() {
      const scene = sceneRef.current
      sceneRef.current = null
      scene?.canvas.removeEventListener('webglcontextlost', sceneUnavailable)
      scene?.dispose()
    }

    function sceneUnavailable() {
      unavailable = true
      releaseScene()
      setView('static')
    }

    let prewarmTimer = 0
    let idleId = 0

    function enter(warmOnly = false) {
      if ((!visible && !warmOnly) || disposed || unavailable || sceneRef.current || !factory) return
      try {
        const scene = factory(container, framing, latestTheme.current, () => {
          if (!disposed && !unavailable) setView('scene')
        }, {
          onRepChange: setReps,
          onPulseChange: setBpm,
          onCallout: (x, y, opacity, quadrant) => {
            const node = calloutRef.current
            if (!node) return
            if (opacity <= 0.015) {
              node.style.opacity = '0'
              return
            }
            node.style.opacity = opacity.toFixed(3)
            node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
            const stem = calloutStemRef.current
            if (stem) stem.dataset.quadrant = quadrant
          },
        })
        sceneRef.current = scene
        scene.canvas.addEventListener('webglcontextlost', sceneUnavailable)
        scene.setReducedMotion(motion.matches)
        scene.setProgress(progress)
        scene.setExplodeOverride(latestWorkbench.current.explode)
        scene.setFocusedPart(latestWorkbench.current.part)
        scene.setExercise(latestExercise.current)
        scene.setZoom(latestZoom.current)
        if (pendingRep.current) {
          pendingRep.current = false
          scene.triggerRep()
        }
        scene.setActive(visible && !document.hidden && !pausedRef.current)
      } catch {
        sceneUnavailable()
      }
    }

    function ensureFactory(warmOnly = false) {
      if (factory) {
        enter(warmOnly)
        return
      }
      if (requested) return
      requested = true
      void import('./motionTrackModel').then(module => {
        factory = module.createMotionTrackScene
        enter(warmOnly)
      }).catch(() => {
        if (!disposed) sceneUnavailable()
      })
    }

    // Pre-warm Three.js + shader compilation once while the visitor is idle at the top of the page,
    // then immediately sleep at 0% GPU until #showcase actually enters view. This eliminates the
    // 100–300ms mid-scroll freeze when swiping into #showcase on mobile CPUs.
    prewarmTimer = window.setTimeout(() => {
      if (disposed || unavailable || sceneRef.current) return
      const runWarm = () => { if (!disposed && !unavailable && !sceneRef.current) ensureFactory(true) }
      if ('requestIdleCallback' in window) {
        idleId = window.requestIdleCallback(runWarm, { timeout: 1800 })
      } else {
        runWarm()
      }
    }, 900)

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      visibleRef.current = visible
      if (!visible) {
        cancelAnimationFrame(frame)
        window.clearTimeout(settle)
        frame = 0
        sceneRef.current?.setActive(false)
        return
      }

      cancelAnimationFrame(frame)
      readScroll()
      sceneRef.current?.setActive(!document.hidden && !pausedRef.current)
      ensureFactory(false)
    }, { rootMargin: '250px 0px 250px 0px' })

    function updateSize() {
      span = runway(section, stage)
      sceneRef.current?.resize()
      scheduleScroll()
    }

    const resize = new ResizeObserver(updateSize)
    resize.observe(section)
    resize.observe(container)
    resize.observe(framing)
    intersection.observe(stage)

    function updateMotion() {
      retainChapter.current = visible && Math.abs(stage.getBoundingClientRect().top) < 2
      setReduced(motion.matches)
      sceneRef.current?.setReducedMotion(motion.matches)
      scheduleScroll()
    }

    function updateVisibility() {
      sceneRef.current?.setActive(visible && !document.hidden && !pausedRef.current)
    }

    function zoomOnWheel(event: WheelEvent) {
      if (!event.ctrlKey || !sceneRef.current) return
      event.preventDefault()
      event.stopPropagation()
      updateZoom(latestZoom.current * Math.exp(-event.deltaY * 0.008))
    }

    framing.addEventListener('wheel', zoomOnWheel, { passive: false })
    window.addEventListener('scroll', scheduleScroll, { passive: true })
    window.addEventListener('resize', updateSize, { passive: true })
    document.addEventListener('visibilitychange', updateVisibility)
    motion.addEventListener('change', updateMotion)

    return () => {
      disposed = true
      window.clearTimeout(prewarmTimer)
      if (idleId && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId)
      cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      intersection.disconnect()
      resize.disconnect()
      framing.removeEventListener('wheel', zoomOnWheel)
      window.removeEventListener('scroll', scheduleScroll)
      window.removeEventListener('resize', updateSize)
      document.removeEventListener('visibilitychange', updateVisibility)
      motion.removeEventListener('change', updateMotion)
      releaseScene()
    }
  }, [updateZoom])

  const selectExercise = useCallback((next: ExerciseId) => {
    latestExercise.current = next
    setExercise(next)
    sceneRef.current?.setExercise(next)
    const preset = exercisePresets.find(({ id }) => id === next)
    if (preset) setBpm(preset.baseBpm)
    onSound?.('tick')
  }, [onSound])

  const simulateRep = useCallback(() => {
    const scene = sceneRef.current
    if (scene) {
      if (!scene.triggerRep()) return
    } else {
      if (view === 'static' || pendingRep.current) return
      pendingRep.current = true
    }
    onSound?.('rep')
  }, [onSound, view])

  const recenterOrbit = useCallback(() => {
    orbitOffset.current = { yaw: 0, pitch: 0 }
    sceneRef.current?.resetOrbit()
    sceneRef.current?.setPointer(0, 0)
    setHasOrbit(false)
  }, [])

  const resetWorkbench = useCallback(() => {
    recenterOrbit()
    setWorkbench(initialWorkbench)
    updateZoom(1)
  }, [recenterOrbit, updateZoom])

  useEffect(() => {
    if (commandNonce === undefined || commandNonce === lastCommand.current) return
    lastCommand.current = commandNonce
    if (commandAction === 'explode') {
      setWorkbench(current => ({ ...current, explode: 1 }))
      onSound?.('toggleOn')
    } else if (commandAction === 'rep') {
      simulateRep()
    } else if (commandAction === 'reset') {
      resetWorkbench()
    }
  }, [commandNonce, commandAction, onSound, resetWorkbench, simulateRep])

  function selectBeat(index: number) {
    const stage = stageRef.current!
    const section = sectionRef.current!
    const progress = chapters[index].still
    if (reduced) {
      activeRef.current = index
      setActiveBeat(index)
      paintStage(getStageNodes(stage), progress, index, false, true)
      sceneRef.current?.setProgress(progress)
      return
    }
    scrollTo(window.scrollY + section.getBoundingClientRect().top + runway(section, stage) * progress)
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    const scene = sceneRef.current
    if (event.button !== 0 || view !== 'scene' || !scene) return
    const touches = touchPointers.current
    const point = { x: event.clientX, y: event.clientY }
    if (event.pointerType === 'touch') {
      if (touches.size === 2 || (dragRef.current && touches.size === 0)) return
      touches.set(event.pointerId, point)
    } else if (!event.isPrimary || dragRef.current || touches.size) return
    event.currentTarget.setPointerCapture(event.pointerId)
    if (touches.size === 2) {
      pinchDistance.current = pinchSpan(touches)
      dragRef.current = null
    } else {
      dragRef.current = { id: event.pointerId, ...point, moved: false }
    }
    setDragging(true)
    scene.setPointer(0, 0)
  }

  function movePointer(event: PointerEvent<HTMLDivElement>) {
    const scene = sceneRef.current
    if (!scene) return
    const touches = touchPointers.current
    const point = touches.get(event.pointerId)
    if (point) {
      point.x = event.clientX
      point.y = event.clientY
      if (touches.size === 2) {
        const distance = pinchSpan(touches)
        updateZoom(latestZoom.current * distance / pinchDistance.current)
        pinchDistance.current = distance
        return
      }
    }
    const drag = dragRef.current
    if (drag?.id === event.pointerId) {
      const x = event.clientX - drag.x
      const y = event.clientY - drag.y
      const touch = event.pointerType === 'touch'
      if (!drag.moved) {
        if (touch ? Math.abs(x) < 4 || Math.abs(x) <= Math.abs(y) : Math.hypot(x, y) < 4) return
        drag.moved = true
        setHasOrbit(true)
      }
      drag.x = event.clientX
      drag.y = event.clientY
      const offset = orbitOffset.current
      offset.yaw -= x * 0.0085
      if (!touch) offset.pitch = Math.max(-0.85, Math.min(0.85, offset.pitch + y * 0.007))
      scene.setOrbitOffset(offset.yaw, offset.pitch)
      return
    }
    if (drag || event.pointerType === 'touch') return
    const bounds = event.currentTarget.getBoundingClientRect()
    scene.setPointer(
      2 * (event.clientX - bounds.left) / bounds.width - 1,
      2 * (event.clientY - bounds.top) / bounds.height - 1,
    )
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    const touches = touchPointers.current
    if (!touches.delete(event.pointerId) && dragRef.current?.id !== event.pointerId) return
    const [remaining] = touches
    dragRef.current = remaining ? { id: remaining[0], ...remaining[1], moved: false } : null
    setDragging(Boolean(remaining))
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  function chapterButtons() {
    return showcaseBeats.map((item, index) => (
      <button
        key={item.id}
        type="button"
        aria-controls={`showcase-${item.id}`}
        aria-label={`${item.index} ${chapters[index].label}`}
        aria-pressed={activeBeat === index}
        title={chapters[index].label}
        onClick={() => selectBeat(index)}
        className={`inline-grid size-8 place-items-center font-mono text-[11px] font-medium tabular-nums text-[var(--muted)] hover:bg-[color-mix(in_srgb,var(--ink)_7%,transparent)] hover:text-[var(--ink)] sm:size-9 lg:size-10 ${pressed}`}
      >
        {item.index}
      </button>
    ))
  }

  return (
    <section
      ref={sectionRef}
      id="showcase"
      tabIndex={-1}
      aria-labelledby="motiontrack-heading"
      className={`relative w-full scroll-mt-[calc(-1*var(--anchor-offset))] bg-[var(--paper)] ${reduced ? '' : 'min-h-[340vh] lg:min-h-[440vh]'}`}
    >
      <div
        ref={stageRef}
        data-motiontrack-stage
        className="sticky top-0 isolate h-[100svh] w-full overflow-hidden text-[var(--ink)] [--studio-x:50%] lg:[--studio-x:62%]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: dark
              ? 'radial-gradient(ellipse at var(--studio-x) 46%, #1b1917 0%, #121110 50%, #0e0e0d 92%)'
              : 'radial-gradient(ellipse at var(--studio-x) 44%, #faf8f3 0%, #f4f1ea 56%, #ebe5da 100%)',
          }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-[linear-gradient(to_bottom,var(--paper),transparent)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(to_top,var(--paper),transparent)]" />

        <div className="relative mx-auto grid size-full max-w-[105rem] grid-rows-[auto_minmax(0,1fr)_auto] gap-2.5 px-3 pt-[max(5rem,calc(var(--nav-height,3.5rem)+1rem))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:gap-4 sm:px-7 lg:px-[clamp(2rem,4vw,5rem)] [@media(max-height:560px)]:gap-1.5 [@media(max-height:560px)]:pt-[calc(var(--nav-height,3.5rem)+0.5rem)] [@media(max-height:560px)]:pb-2.5">
          <header className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 id="motiontrack-heading" className="font-mono text-[10px] tracking-[0.14em] text-[var(--accent-fg)] uppercase sm:text-xs">
                MotionTrack
              </h2>
              <p role="status" className="flex items-center gap-1.5 font-mono text-[10px] leading-none text-[var(--muted)] sm:text-[11px]">
                <span aria-hidden="true" className={`size-1.5 rounded-full ${view === 'static' ? 'bg-[var(--muted)]' : 'bg-[var(--sage)]'}`} />
                {view === 'static' ? 'Static view' : 'Simulated telemetry'}
              </p>
            </div>
            <div className="mt-1.5 grid min-w-0 sm:mt-2">
              {showcaseBeats.map((item, index) => (
                <h3
                  key={item.id}
                  id={`showcase-${item.id}-title`}
                  data-chapter-index={index}
                  aria-hidden={activeBeat !== index}
                  style={initialChapterStyle(index)}
                  className="col-start-1 row-start-1 self-start font-serif text-[clamp(2rem,4.6vw,4.125rem)] leading-none font-normal tracking-[-0.02em] will-change-[opacity,transform] [@media(max-height:440px)]:text-2xl"
                >
                  {item.title}
                </h3>
              ))}
            </div>
          </header>

          <div className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-y-2 lg:grid-cols-[clamp(15rem,23vw,22rem)_minmax(0,1fr)_3.5rem] lg:grid-rows-1 lg:gap-x-[clamp(1rem,2vw,2.75rem)]">
            <div className="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-1 lg:col-start-2 lg:row-start-1">
              <div role="group" aria-label="3D workbench" className={`flex max-w-full flex-wrap justify-end divide-x divide-[var(--hairline)] justify-self-end ${panel}`}>
                <button
                  ref={explodeButtonRef}
                  type="button"
                  aria-pressed={exploded}
                  disabled={view !== 'scene'}
                  onClick={() => {
                    setWorkbench({ explode: exploded ? 0 : 1, part: 'all' })
                    onSound?.(exploded ? 'toggleOff' : 'toggleOn')
                  }}
                  className={workbenchButton}
                >
                  {exploded ? 'Assemble' : 'Explode'}
                </button>
                <button type="button" data-cursor="REP" disabled={view !== 'scene'} onClick={simulateRep} className={`${workbenchButton} gap-1.5 sm:gap-2`}>
                  Simulate Rep
                  <span aria-hidden="true" className="border-l border-[var(--hairline)] pl-1.5 tabular-nums text-[var(--accent-fg)] sm:pl-2">
                    {String(reps).padStart(2, '0')}/12
                  </span>
                </button>
                <div role="group" aria-label="Zoom" className="flex items-stretch">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    disabled={view !== 'scene' || zoom <= minZoom}
                    onClick={() => updateZoom(latestZoom.current - zoomStep)}
                    className={zoomButton}
                  >
                    <span aria-hidden="true" className="text-sm">−</span>
                  </button>
                  <output aria-label="Zoom level" aria-live="off" className="grid w-9 place-items-center font-mono text-[10px] tabular-nums text-[var(--muted)]">
                    {zoom.toFixed(2).replace(/0$/, '')}×
                  </output>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    disabled={view !== 'scene' || zoom >= maxZoom}
                    onClick={() => updateZoom(latestZoom.current + zoomStep)}
                    className={zoomButton}
                  >
                    <span aria-hidden="true" className="text-sm">+</span>
                  </button>
                </div>
                <button
                  type="button"
                  disabled={!canReset}
                  onClick={() => {
                    explodeButtonRef.current?.focus({ preventScroll: true })
                    resetWorkbench()
                  }}
                  className={workbenchButton}
                >
                  Reset
                </button>
                <span role="status" className="sr-only">{reps} of 12 reps</span>
              </div>

              <div
                ref={framingRef}
                data-cursor={view === 'scene' ? (dragging ? 'ORBIT' : 'DRAG') : undefined}
                onPointerDown={startDrag}
                onPointerMove={movePointer}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
                onLostPointerCapture={finishDrag}
                onPointerLeave={() => sceneRef.current?.setPointer(0, 0)}
                onDoubleClick={() => {
                  recenterOrbit()
                  setWorkbench(current => ({ ...current, part: 'all' }))
                }}
                className="relative min-h-0 min-w-0 touch-pan-y overflow-hidden select-none data-[cursor=DRAG]:cursor-grab data-[cursor=ORBIT]:cursor-grabbing"
              >
                <div ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
                <div
                  ref={calloutRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 z-10 will-change-[transform,opacity]"
                  style={{ opacity: 0 }}
                >
                  <span className="absolute -top-[6px] -left-[6px] grid size-3 place-items-center rounded-full border border-[var(--accent-fg)]/80">
                    <span className="size-1.5 rounded-full bg-[var(--accent-fg)]" />
                  </span>
                  <div
                    ref={calloutStemRef}
                    data-quadrant="up-right"
                    className="group relative"
                  >
                    <svg
                      width="40"
                      height="26"
                      viewBox="0 0 40 26"
                      fill="none"
                      className="absolute -top-[26px] left-[3px] text-[var(--accent-fg)] group-data-[quadrant=up-left]:left-[-43px] group-data-[quadrant=up-left]:-scale-x-100 group-data-[quadrant=down-right]:top-[0px] group-data-[quadrant=down-right]:-scale-y-100 group-data-[quadrant=down-left]:top-[0px] group-data-[quadrant=down-left]:left-[-43px] group-data-[quadrant=down-left]:-scale-x-100 group-data-[quadrant=down-left]:-scale-y-100"
                    >
                      <path d="M0 26 L18 6 L40 6" stroke="currentColor" strokeWidth="1" strokeOpacity="0.86" />
                    </svg>
                    {selectedSpec && (
                      <div className="absolute -top-[33px] left-[42px] flex items-center gap-1.5 border border-[var(--accent-fg)]/45 bg-[var(--elevated)]/94 px-2 py-1 font-mono text-[10px] leading-none tracking-[0.09em] whitespace-nowrap text-[var(--ink)] uppercase backdrop-blur-xs group-data-[quadrant=up-left]:right-[42px] group-data-[quadrant=up-left]:left-auto group-data-[quadrant=down-right]:top-[11px] group-data-[quadrant=down-left]:top-[11px] group-data-[quadrant=down-left]:right-[42px] group-data-[quadrant=down-left]:left-auto">
                        <span className="text-[var(--accent-fg)]">{selectedCode}</span>
                        <span className="text-[var(--hairline)]">/</span>
                        <span>{selectedSpec.shortLabel}</span>
                      </div>
                    )}
                  </div>
                </div>
                {view !== 'scene' && (
                  <img
                    src={`${import.meta.env.BASE_URL}showcase/motiontrack.avif`}
                    width={1200}
                    height={600}
                    decoding="async"
                    loading="lazy"
                    draggable={false}
                    alt={view === 'static' ? 'MotionTrack forearm enclosure with 08 lit on the OLED' : ''}
                    className="pointer-events-none absolute top-1/2 left-1/2 max-h-[96%] w-[min(98%,58rem)] -translate-1/2 object-contain"
                  />
                )}
              </div>

              <p
                data-scroll-hint
                className="pointer-events-none hidden items-center gap-1.5 justify-self-center text-[10px] font-medium text-[var(--muted)] motion-safe:max-lg:flex"
                style={{ opacity: 1 }}
              >
                <ArrowDown size={12} aria-hidden="true" />
                Scroll to explore
              </p>
            </div>

            <div className={`relative col-start-1 row-start-2 grid min-w-0 lg:row-start-1 lg:self-center ${panel}`}>
              <div className={`col-start-1 row-start-1 grid transition-opacity duration-250 ${selectedSpec ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
                {showcaseBeats.map((item, index) => (
                  <article
                    key={item.id}
                    id={`showcase-${item.id}`}
                    data-chapter-index={index}
                    aria-labelledby={`showcase-${item.id}-title`}
                    aria-hidden={Boolean(selectedSpec) || activeBeat !== index}
                    style={initialChapterStyle(index)}
                    className={`col-start-1 row-start-1 min-w-0 self-center px-3.5 py-2.5 will-change-[opacity,transform] sm:px-5 lg:p-6 [@media(max-height:440px)]:py-2 ${activeBeat !== index ? 'pointer-events-none' : ''}`}
                  >
                    <p className="flex items-center gap-2 font-mono text-[10px] leading-tight tracking-[0.12em] text-[var(--accent-fg)] uppercase lg:text-[11px]">
                      <span aria-hidden="true" className="h-px w-3.5 bg-current lg:w-5" />
                      {item.kicker}
                    </p>
                    <p className="mt-1.5 font-sans text-[13px] leading-[1.42] text-pretty text-[var(--muted)] sm:text-sm lg:mt-3 lg:leading-relaxed [@media(max-height:440px)]:text-xs">
                      {item.body}
                    </p>
                    <dl className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-[var(--hairline)] pt-2 font-mono text-[10px] leading-tight lg:mt-4 lg:pt-3 lg:text-[11px] [@media(max-height:440px)]:hidden">
                      <dt className="text-[var(--muted)]">{item.telemetryLabel}</dt>
                      <dd className="font-medium text-[var(--accent-fg)]">{item.telemetryValue}</dd>
                    </dl>
                    {index === 3 && (
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2 font-mono text-[10px] [@media(max-height:440px)]:hidden">
                        <span className="flex items-center gap-1.5 text-[var(--ink)] tabular-nums">
                          <span aria-hidden="true" className="size-1.5 rounded-full bg-[#e05252]" />
                          {bpm} BPM · {activeExercise.shortLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setWorkbench(current => ({ ...current, part: 'phone' }))
                            onSound?.('tick')
                          }}
                          className="text-[var(--accent-fg)] underline-offset-4 hover:underline"
                        >
                          Open app →
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {selectedSpec && (
                <article
                  key={selectedSpec.id}
                  aria-live="polite"
                  className="col-start-1 row-start-1 min-w-0 self-center px-3.5 py-2.5 sm:px-5 lg:p-6 [@media(max-height:440px)]:py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-2 font-mono text-[10px] leading-tight tracking-[0.12em] text-[var(--accent-fg)] uppercase lg:text-[11px]">
                      <span aria-hidden="true" className="h-px w-3.5 bg-current lg:w-5" />
                      Component {selectedCode} / {String(hardwareSpecs.length).padStart(2, '0')}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setWorkbench(current => ({ ...current, part: 'all' }))
                        onSound?.('tick')
                      }}
                      className="font-mono text-[10px] text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
                    >
                      Close ×
                    </button>
                  </div>
                  <h4 className="mt-1.5 font-serif text-lg leading-[1.15] font-normal tracking-[-0.015em] text-[var(--ink)] sm:text-xl lg:mt-2 lg:text-[1.4rem]">
                    {selectedSpec.label}
                  </h4>
                  <p className="mt-1.5 font-sans text-[12.5px] leading-[1.48] text-pretty text-[var(--ink)]/88 sm:text-[13.5px] lg:mt-2.5 lg:leading-[1.58] [@media(max-height:440px)]:text-xs">
                    {selectedSpec.detail}
                  </p>
                  {selectedSpec.id === 'phone' ? (
                    <div className="mt-2.5 space-y-2 border-t border-[var(--hairline)] pt-2.5 lg:mt-3.5 lg:space-y-2.5 lg:pt-3">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.08em] text-[var(--muted)] uppercase">
                        <span>Choose exercise</span>
                        <span className="text-[var(--accent-fg)] tabular-nums">{String(reps).padStart(2, '0')}/12 reps</span>
                      </div>
                      <div role="group" aria-label="Choose exercise" className="grid grid-cols-3 divide-x divide-[var(--hairline)] border border-[var(--hairline)]">
                        {exercisePresets.map(preset => (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={exercise === preset.id}
                            onClick={() => selectExercise(preset.id)}
                            className={`min-h-8 px-1.5 font-mono text-[10.5px] font-medium transition-colors text-[color-mix(in_srgb,var(--ink)_82%,var(--muted))] hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] hover:text-[var(--ink)] ${pressed}`}
                          >
                            {preset.shortLabel}
                          </button>
                        ))}
                      </div>
                      <dl className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[10.5px] leading-tight">
                        <div className="flex items-center gap-1.5">
                          <span aria-hidden="true" className="size-1.5 rounded-full bg-[#e05252]" />
                          <dt className="text-[var(--muted)]">Pulse</dt>
                          <dd className="font-medium text-[var(--ink)] tabular-nums">{bpm} BPM</dd>
                        </div>
                        <dd className="text-[var(--sage)]">In range · {activeExercise.targetZone}</dd>
                      </dl>
                    </div>
                  ) : (
                    <dl className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-[var(--hairline)] pt-2 font-mono text-[10px] leading-tight lg:mt-3.5 lg:pt-2.5 lg:text-[11px] [@media(max-height:440px)]:hidden">
                      <dt className="text-[var(--muted)]">Spec</dt>
                      <dd className="font-medium text-[var(--accent-fg)]">{selectedSpec.spec}</dd>
                    </dl>
                  )}
                </article>
              )}
            </div>

            <div role="group" aria-label="Showcase chapters" className="col-start-3 row-start-1 hidden items-center justify-end lg:flex">
              <div className="flex items-stretch gap-1.5">
                <div className="relative w-px bg-[var(--hairline)]" aria-hidden="true">
                  <div
                    data-story-progress
                    className="absolute inset-0 origin-top bg-[var(--accent)] will-change-transform"
                    style={{ transform: 'scaleY(0)' }}
                  />
                </div>
                <div className="grid gap-0.5">{chapterButtons()}</div>
              </div>
            </div>
          </div>

          <footer className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-1.5 gap-y-1.5 border-t border-[var(--hairline)] pt-2 sm:gap-x-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <div className="col-span-2 min-w-0 lg:col-span-1">
              <p role="status" className="mb-1.5 font-mono text-[11px] leading-tight text-[var(--muted)]">
                {selectedSpec ? (
                  <>Inspecting <span className="text-[var(--ink)]">{selectedSpec.label}</span> · Click again or Reset to exit</>
                ) : 'Select a component · Drag to orbit · Pinch or +/- to zoom'}
              </p>
              <div role="group" aria-label="Hardware components" className={`flex w-full divide-x divide-[var(--hairline)] sm:w-fit ${panel}`}>
                {hardwareSpecs.map(part => (
                  <button
                    key={part.id}
                    type="button"
                    title={part.detail}
                    aria-pressed={part.id === workbench.part}
                    onClick={() => {
                      setWorkbench(current => ({ ...current, part: current.part === part.id ? 'all' : part.id }))
                      onSound?.('tick')
                    }}
                    className={`${hardwareButton} flex-1 px-1 text-[10px] sm:flex-none sm:px-2.5 sm:text-[11px]`}
                  >
                    {part.shortLabel}
                  </button>
                ))}
              </div>
            </div>
            <p
              data-scroll-hint
              className="pointer-events-none hidden items-center gap-1.5 px-2 text-xs font-medium whitespace-nowrap text-[var(--muted)] motion-safe:lg:flex"
              style={{ opacity: 1 }}
            >
              <ArrowDown size={12} aria-hidden="true" />
              Scroll to explore
            </p>
            <div role="group" aria-label="Showcase chapters" className="col-start-1 flex items-center gap-0.5 lg:hidden">
              {chapterButtons()}
            </div>
            <button
              type="button"
              aria-haspopup="dialog"
              data-cursor="OPEN"
              onClick={event => {
                event.currentTarget.focus({ preventScroll: true })
                onOpenCaseStudy()
              }}
              className="col-start-2 inline-flex min-h-9 max-w-full items-center justify-center gap-1.5 justify-self-end bg-[var(--ink)] px-2.5 py-1.5 text-left font-sans text-[11px] leading-tight font-medium text-[var(--paper)] hover:bg-[var(--accent)] hover:text-[var(--elevated)] sm:min-h-10 sm:gap-2.5 sm:px-4 sm:text-xs lg:col-start-3"
            >
              Check out this project
              <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
            </button>
          </footer>
        </div>
      </div>
    </section>
  )
}
