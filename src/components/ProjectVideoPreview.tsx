import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent, KeyboardEvent, ReactNode, RefObject } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { t } from '@/data/portfolio'
import type { Locale, ProjectMedia } from '@/types/portfolio'

type ProjectVideoPreviewProps = {
  media: ProjectMedia
  locale: Locale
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
   inside a card without nesting an interactive element in another one.
   --------------------------------------------------------------------------- */
function CardPreview({ media, locale, active = false, paused = false, className = '' }: ProjectVideoPreviewProps) {
  const zh = locale === 'zh'
  const stageRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const reduced = useReducedMotion()
  const onScreen = useInView(stageRef, { amount: 0.25 })
  const visible = useDocumentVisible()
  const [failed, setFailed] = useState(false)

  const shouldPlay = !paused && active && onScreen && visible && !reduced && !failed
  const { playing, mediaProps } = useManagedPlayback(videoRef, shouldPlay)

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className={`relative aspect-[16/10] overflow-hidden rounded-xl bg-[#05070a] ring-1 ring-black/60 ${className}`}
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
          className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035] group-has-[:focus-visible]:scale-[1.035]"
          {...mediaProps}
        >
          <Sources media={media} onFail={() => setFailed(true)} />
        </video>
      )}

      {/* Bottom scrim keeps the pill legible over any frame */}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
      {/* Lit glass edge, drawn over the picture */}
      <span className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0_rgb(255_255_255/0.16),inset_0_0_0_1px_rgb(255_255_255/0.07)]" />

      {!failed && (
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-black/72 py-1 pr-3 pl-2.5 font-mono text-[11px] font-medium text-white ring-1 ring-white/15">
          <span className="relative flex size-1.5 shrink-0">
            {/* Remounts on each play, so it pulses twice then rests (WCAG 2.2.2) */}
            {playing && <span className="status-ping absolute inset-0 rounded-full bg-cyan-300" />}
            <span className={`relative size-1.5 rounded-full transition-colors duration-300 ${playing ? 'bg-cyan-300' : 'bg-white/50'}`} />
          </span>
          <span>
            {zh ? '预览' : 'PREVIEW'} · <span className="tabular-nums">{media.duration}</span>
          </span>
        </span>
      )}

      {/* Expand cue: appears when the card is touched. Always shown where there is no hover. */}
      <span className="absolute top-3 right-3 grid size-7 translate-y-1 scale-90 place-items-center rounded-full bg-black/72 text-white opacity-0 ring-1 ring-white/15 transition duration-500 ease-out group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100 group-has-[:focus-visible]:translate-y-0 group-has-[:focus-visible]:scale-100 group-has-[:focus-visible]:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:scale-100 [@media(hover:none)]:opacity-100">
        <Maximize2 size={13} strokeWidth={2} />
      </span>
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
      className="grid size-9 shrink-0 place-items-center rounded-full bg-white/12 text-white transition-colors duration-200 hover:bg-white/24 focus-visible:outline-[#7dd3fc]"
    >
      {children}
    </motion.button>
  )
}

function TheaterPreview({ media, locale, label, paused = false, className = '' }: ProjectVideoPreviewProps) {
  const zh = locale === 'zh'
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
  const regionLabel = label ?? (zh ? '项目演示视频' : 'Project showcase video')

  return (
    <figure aria-label={regionLabel} className={`m-0 ${className}`}>
      <div
        ref={stageRef}
        className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#05070a] shadow-[0_28px_70px_-28px_rgb(0_0_0/0.6),0_10px_24px_-10px_rgb(0_0_0/0.4)] ring-1 ring-black/60"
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

        <span className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0_rgb(255_255_255/0.16),inset_0_0_0_1px_rgb(255_255_255/0.07)]" />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent" />

        {failed ? (
          <p role="status" className="absolute inset-x-3 bottom-3 rounded-2xl bg-black/65 px-4 py-3 text-center text-[13px] text-white ring-1 ring-white/15 backdrop-blur-xl">
            {zh ? '视频暂时无法播放' : 'Video unavailable right now'}
          </p>
        ) : (
          <div className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-2 rounded-2xl bg-black/55 px-2 py-1.5 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_8px_24px_-8px_rgb(0_0_0/0.6)] ring-1 ring-white/12 backdrop-blur-xl backdrop-saturate-150 sm:inset-x-3 sm:bottom-3 sm:gap-3 sm:px-2.5">
            <ControlButton label={playing ? (zh ? '暂停视频' : 'Pause video') : (zh ? '播放视频' : 'Play video')} onClick={togglePlay}>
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

            <span aria-hidden="true" className="w-8 shrink-0 text-right font-mono text-[11px] tabular-nums text-white/90">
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
              aria-label={zh ? '视频进度' : 'Video progress'}
              aria-valuetext={zh ? `${clock(elapsed)}，共 ${clock(total)}` : `${clock(elapsed)} of ${clock(total)}`}
              className="scrubber min-w-0 flex-1"
            />
            <span aria-hidden="true" className="w-8 shrink-0 font-mono text-[11px] tabular-nums text-white/65">
              {clock(total)}
            </span>

            <ControlButton label={muted ? (zh ? '取消静音' : 'Unmute') : (zh ? '静音' : 'Mute')} onClick={toggleMute}>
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

      <figcaption className="mt-3.5 px-1 text-pretty text-[13px] leading-relaxed text-muted">
        {t(media.caption, locale)}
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
