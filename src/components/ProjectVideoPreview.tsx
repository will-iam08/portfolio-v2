import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent, KeyboardEvent, ReactNode, RefObject } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { Pause, Play, Volume2, VolumeX } from 'lucide-react'
import type { ProjectMedia } from '@/types/portfolio'

type ProjectVideoPreviewProps = {
  media: ProjectMedia
  variant?: 'card' | 'theater'
  /**
   * Card variant only: the card is asking for motion (pointer hover, keyboard focus, or the card
   * being scrolled into view). The video still pauses on its own when it is off-screen, the tab is
   * hidden, or the visitor prefers reduced motion.
   */
  active?: boolean
  /** Forces playback to pause (e.g. while a parent modal or drawer is closing). */
  paused?: boolean
  /** Accessible name for the theater region (the project title). */
  label?: string
  className?: string
}

const SPRING = { type: 'spring', stiffness: 520, damping: 34 } as const
/** timeupdate lands ~4x a second; a matching linear transition turns those steps into a smooth line. */
const TIMELINE_TRANSITION = 'transform 300ms linear'

/** "0:31" -> 31. Used until the browser reports the real duration. */
function parseClock(value: string) {
  const [minutes = 0, seconds = 0] = value.split(':').map(Number)
  return (minutes || 0) * 60 + (seconds || 0)
}

function clock(totalSeconds: number) {
  const whole = Math.max(0, Math.floor(totalSeconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

function useDocumentVisible() {
  const [visible, setVisible] = useState(() => !document.hidden)
  useEffect(() => {
    const update = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return visible
}

/** WebM first when offered (smaller on supporting browsers), MP4 as the universal fallback. */
function Sources({ media, onFail }: { media: ProjectMedia; onFail: () => void }) {
  return (
    <>
      {media.videoWebm && <source src={media.videoWebm} type="video/webm" />}
      {/* An error on the last source means every source failed. */}
      <source src={media.videoMp4} type="video/mp4" onError={onFail} />
    </>
  )
}

/**
 * Keeps a muted looping video playing only while it should: wanted, on-screen, tab visible.
 * Returns the live playing state so callers can reflect what the browser is actually doing.
 */
function useManagedPlayback(
  videoRef: RefObject<HTMLVideoElement | null>,
  shouldPlay: boolean,
) {
  const [playing, setPlaying] = useState(false)

  // React sets `muted` as a property but not as an attribute; autoplay policies read the property.
  useLayoutEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.defaultMuted = true
    video.muted = true
  }, [videoRef])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (shouldPlay) {
      // Rejects when autoplay is blocked or a pause() lands first; the poster simply stays up.
      video.play().catch(() => {})
    } else {
      video.pause()
    }
  }, [shouldPlay, videoRef])

  return {
    playing,
    mediaProps: {
      onPlaying: () => setPlaying(true),
      onPause: () => setPlaying(false),
    },
  }
}

/* ---------------------------------------------------------------------------
   Card: a purely visual preview. Nothing in here is focusable or announced, so it can live
   beside a button without nesting one interactive element in another. A hairline along the
   bottom edge fills as the film runs, like a timeline.
   --------------------------------------------------------------------------- */
function CardPreview({ media, active = false, paused = false, className = '' }: ProjectVideoPreviewProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const timelineRef = useRef<HTMLSpanElement>(null)
  const lastProgress = useRef(0)
  const reduced = useReducedMotion()
  const onScreen = useInView(stageRef, { amount: 0.25 })
  const visible = useDocumentVisible()
  const [failed, setFailed] = useState(false)

  const shouldPlay = !paused && active && onScreen && visible && !reduced && !failed
  const { playing, mediaProps } = useManagedPlayback(videoRef, shouldPlay)

  // Written straight to the DOM: timeupdate fires ~4x a second and must not re-render the card.
  function follow(video: HTMLVideoElement) {
    const line = timelineRef.current
    if (!line || !(video.duration > 0)) return
    const progress = video.currentTime / video.duration
    if (progress < lastProgress.current - 0.2) {
      // The loop wrapped: snap back instead of sliding the whole way home.
      line.style.transition = 'none'
      line.style.transform = 'scaleX(0)'
      requestAnimationFrame(() => { line.style.transition = TIMELINE_TRANSITION })
    } else {
      line.style.transform = `scaleX(${progress})`
    }
    lastProgress.current = progress
  }

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      data-cursor="PLAY"
      className={`relative aspect-[16/10] overflow-hidden rounded-[2px] bg-[#0c0b0a] ${className}`}
    >
      {failed ? (
        <img src={media.poster} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <video
          ref={videoRef}
          poster={media.poster}
          muted
          loop
          playsInline
          preload="none"
          tabIndex={-1}
          disablePictureInPicture
          disableRemotePlayback
          onError={() => setFailed(true)}
          onTimeUpdate={event => follow(event.currentTarget)}
          className="absolute inset-0 size-full object-cover transition-transform duration-[900ms] ease-out group-hover/spread:scale-[1.025] group-has-[:focus-visible]/spread:scale-[1.025]"
          {...mediaProps}
        >
          <Sources media={media} onFail={() => setFailed(true)} />
        </video>
      )}

      {/* A low scrim keeps the timecode legible over any frame */}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />

      {!failed && (
        <>
          <span className="absolute bottom-3.5 left-4 inline-flex items-center gap-2 font-mono text-[11px] text-[#f1ede6]">
            <span
              className={`size-1.5 rounded-full border border-[#f1ede6] transition-colors duration-300 ${playing ? 'bg-[#f1ede6]' : 'bg-transparent'}`}
            />
            <span className="tabular-nums">{media.duration}</span>
          </span>
          <span
            ref={timelineRef}
            className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#f1ede6]"
            style={{ transform: 'scaleX(0)', transition: TIMELINE_TRANSITION }}
          />
        </>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------------------
   Theater: a full player. Autoplays muted when it appears (unless the visitor prefers reduced
   motion), pauses when scrolled out of view, and the visitor can always take over.
   --------------------------------------------------------------------------- */
function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      whileTap={{ scale: 0.9 }}
      transition={SPRING}
      className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-[#f1ede6] transition-colors duration-200 hover:bg-white/20 focus-visible:outline-[#e28b6b]"
    >
      {children}
    </motion.button>
  )
}

function TheaterPreview({ media, label, paused = false, className = '' }: ProjectVideoPreviewProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const rangeRef = useRef<HTMLInputElement>(null)
  const scrubbing = useRef(false)
  const reduced = useReducedMotion()
  const onScreen = useInView(stageRef, { amount: 0.3 })
  const visible = useDocumentVisible()
  const fallbackDuration = parseClock(media.duration)

  // The visitor's intent. Autoplay is the default; reduced motion starts it paused.
  const [wantsPlay, setWantsPlay] = useState(() => !reduced)
  const [failed, setFailed] = useState(false)
  const [muted, setMuted] = useState(true)
  const [elapsed, setElapsed] = useState(0)
  const [duration, setDuration] = useState(fallbackDuration)

  const shouldPlay = !paused && wantsPlay && onScreen && visible && !failed
  const { playing, mediaProps } = useManagedPlayback(videoRef, shouldPlay)

  const paint = useCallback((time: number, total: number) => {
    const range = rangeRef.current
    if (range && total > 0) {
      range.value = String(time)
      range.style.setProperty('--p', `${Math.min(100, (time / total) * 100)}%`)
    }
    setElapsed(Math.floor(time))
  }, [])

  const readTotal = useCallback((video: HTMLVideoElement) => (
    Number.isFinite(video.duration) && video.duration > 0 ? video.duration : fallbackDuration
  ), [fallbackDuration])

  // While playing, follow the playhead every frame: timeupdate alone only fires ~4x a second.
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      const video = videoRef.current
      if (video && !scrubbing.current) paint(video.currentTime, readTotal(video))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, paint, readTotal])

  function togglePlay() {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      setWantsPlay(true)
      // Called directly as well: when intent was already "play" (autoplay was blocked), the
      // effect would not run again.
      video.play().catch(() => {})
    } else {
      setWantsPlay(false)
      video.pause()
    }
  }

  function toggleMute() {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
    setMuted(video.muted)
  }

  function seek(event: ChangeEvent<HTMLInputElement>) {
    const video = videoRef.current
    if (!video) return
    const time = Number(event.target.value)
    video.currentTime = time
    paint(time, readTotal(video))
  }

  function seekBy(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const video = videoRef.current
    if (!video) return
    // Native range keys step by a fraction of a second; five seconds is what a reel needs.
    event.preventDefault()
    const total = readTotal(video)
    const time = Math.min(total, Math.max(0, video.currentTime + (event.key === 'ArrowRight' ? 5 : -5)))
    video.currentTime = time
    paint(time, total)
  }

  const total = duration || fallbackDuration

  return (
    <figure aria-label={label ?? 'Project showcase video'} className={`m-0 ${className}`}>
      <div
        ref={stageRef}
        className="relative aspect-[16/10] overflow-hidden rounded-[2px] bg-[#0c0b0a] ring-1 ring-black/50"
      >
        {failed ? (
          <img src={media.poster} alt="" className="absolute inset-0 size-full object-contain" />
        ) : (
          <video
            ref={videoRef}
            poster={media.poster}
            muted
            loop
            playsInline
            preload="metadata"
            disablePictureInPicture
            onClick={togglePlay}
            onError={() => setFailed(true)}
            onLoadedMetadata={event => {
              const video = event.currentTarget
              setDuration(readTotal(video))
              paint(video.currentTime, readTotal(video))
            }}
            onSeeked={event => paint(event.currentTarget.currentTime, readTotal(event.currentTarget))}
            onVolumeChange={event => setMuted(event.currentTarget.muted)}
            className="absolute inset-0 size-full cursor-pointer object-contain"
            {...mediaProps}
          >
            <Sources media={media} onFail={() => setFailed(true)} />
          </video>
        )}

        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent" />

        {failed ? (
          <p role="status" className="absolute inset-x-3 bottom-3 rounded-[2px] bg-[#0c0b0a]/90 px-4 py-3 text-center text-[13px] text-[#f1ede6] ring-1 ring-white/15">
            Video unavailable right now
          </p>
        ) : (
          // A matte bar, not frosted glass: nothing here blurs the picture behind it.
          <div className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-2 rounded-lg bg-[#0c0b0a]/85 px-2 py-1.5 text-[#f1ede6] ring-1 ring-white/12 sm:inset-x-3 sm:bottom-3 sm:gap-3 sm:px-2.5">
            <ControlButton label={playing ? 'Pause video' : 'Play video'} onClick={togglePlay}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={playing ? 'pause' : 'play'}
                  initial={{ scale: 0.55, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  exit={{ scale: 0.55, rotate: 20 }}
                  transition={{ duration: 0.14 }}
                  className="inline-flex"
                >
                  {playing
                    ? <Pause size={16} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                    : <Play size={16} fill="currentColor" strokeWidth={0} className="translate-x-px" aria-hidden="true" />}
                </motion.span>
              </AnimatePresence>
            </ControlButton>

            <span aria-hidden="true" className="w-8 shrink-0 text-right font-mono text-[11px] tabular-nums text-[#f1ede6]/90">
              {clock(elapsed)}
            </span>
            <input
              ref={rangeRef}
              type="range"
              min={0}
              max={total}
              step="any"
              defaultValue={0}
              onChange={seek}
              onKeyDown={seekBy}
              onPointerDown={() => { scrubbing.current = true }}
              onPointerUp={() => { scrubbing.current = false }}
              onPointerCancel={() => { scrubbing.current = false }}
              onBlur={() => { scrubbing.current = false }}
              aria-label="Video progress"
              aria-valuetext={`${clock(elapsed)} of ${clock(total)}`}
              className="scrubber min-w-0 flex-1"
            />
            <span aria-hidden="true" className="w-8 shrink-0 font-mono text-[11px] tabular-nums text-[#f1ede6]/65">
              {clock(total)}
            </span>

            <ControlButton label={muted ? 'Unmute' : 'Mute'} onClick={toggleMute}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={muted ? 'muted' : 'sound'}
                  initial={{ scale: 0.55, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.55, opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  className="inline-flex"
                >
                  {muted
                    ? <VolumeX size={16} strokeWidth={1.9} aria-hidden="true" />
                    : <Volume2 size={16} strokeWidth={1.9} aria-hidden="true" />}
                </motion.span>
              </AnimatePresence>
            </ControlButton>
          </div>
        )}
      </div>

      <figcaption className="mt-3.5 text-pretty font-serif text-[1.0625rem] leading-snug text-muted italic">
        {media.caption}
      </figcaption>
    </figure>
  )
}

export function ProjectVideoPreview({ variant = 'card', ...props }: ProjectVideoPreviewProps) {
  // Keyed by the source: a different video always gets a fresh player, never a stale one.
  return variant === 'theater'
    ? <TheaterPreview key={props.media.videoMp4} {...props} />
    : <CardPreview key={props.media.videoMp4} {...props} />
}
