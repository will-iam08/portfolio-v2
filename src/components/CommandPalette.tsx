import { useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, CornerDownLeft, Search, X } from 'lucide-react'
import { profile } from '@/data/portfolio'
import type { Film, Project, Theme } from '@/types/portfolio'

type CommandPaletteProps = {
  closing?: boolean
  onClose: () => void
  theme: Theme
  soundEnabled?: boolean
  projects: Project[]
  films: Film[]
  onSelectProject: (project: Project) => void
  onSelectFilm: (film: Film) => void
  onNavigate: (sectionId: string) => void
  onToggleTheme: () => void
  onToggleSound?: () => void
  onTriggerShowcase?: (action: 'explode' | 'rep' | 'reset') => void
  onCopyEmail: (address?: string) => void
}

const sections = [
  { id: 'intro', title: 'Intro', detail: 'Overview', keywords: 'manifesto home top' },
  { id: 'showcase', title: 'MotionTrack', detail: '3D Showcase', keywords: 'showcase 3D wearable hardware esp32', shortcut: '1' },
  { id: 'projects', title: 'Projects', detail: 'Case Studies', keywords: 'work internship notebook motiontrack software', shortcut: '2' },
  { id: 'about', title: 'About', detail: 'Experience & Life', keywords: 'journey snowboarding tennis dorm waterloo riverside experience electrium awards skills hobbies education leadership teaching honors technical stack gym hiking off the clock path here', shortcut: '3' },
  { id: 'theatre', title: 'The Theatre', detail: 'Films', keywords: 'theater cinema movies se7en la la land prestige usual suspects hail mary', shortcut: '4' },
  { id: 'contact', title: 'Contact', detail: 'Get in Touch', keywords: 'email waterloo gmail github linkedin resume', shortcut: '5' },
]

type Action = { id: string; label: string; keywords: string; detail?: string; shortcut?: string; run: () => void }

export function CommandPalette({
  closing = false, theme, soundEnabled = false, onClose, onNavigate,
  onToggleTheme, onToggleSound,
}: CommandPaletteProps) {
  const listId = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)

  const groups: { label: string; actions: Action[] }[] = [
    {
      label: 'Sections',
      actions: sections.map(({ id, title, detail, keywords, shortcut }) => ({
        id: `section-${id}`,
        label: title,
        detail,
        keywords,
        shortcut,
        run: () => onNavigate(id),
      })),
    },
    {
      label: 'Quick Actions',
      actions: [
        {
          id: 'theme',
          label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
          keywords: 'toggle light dark theme appearance',
          shortcut: 'T',
          run: onToggleTheme,
        },
        ...(onToggleSound ? [{
          id: 'sound',
          label: 'Tactile sound',
          keywords: 'mute audio foley sound',
          detail: soundEnabled ? 'On' : 'Off',
          shortcut: 'M',
          run: onToggleSound,
        }] : []),
        {
          id: 'resume',
          label: 'Open résumé PDF',
          keywords: 'cv resume pdf download',
          detail: 'PDF',
          run: () => window.open(profile.resumePdf, '_blank', 'noopener,noreferrer'),
        },
      ],
    },
  ]

  const terms = query.toLowerCase().trim().split(/\s+/)
  const visibleGroups = groups.map(({ label, actions }) => ({
    label,
    actions: actions.filter(action => {
      const text = `${label} ${action.label} ${action.keywords} ${action.detail ?? ''}`.toLowerCase()
      return terms.every(term => text.includes(term))
    }),
  })).filter(group => group.actions.length > 0)
  const results = visibleGroups.flatMap(group => group.actions)
  const active = Math.min(selected, results.length - 1)
  const activeAction = results[active]
  const optionId = (action: Action) => `${listId}-${action.id}`

  function run(action: Action) {
    if (closing) return
    onClose()
    action.run()
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (closing || event.nativeEvent.isComposing) return
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && results.length) {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = (active + step + results.length) % results.length
      setSelected(next)
      const list = listRef.current
      const option = document.getElementById(optionId(results[next]))
      if (list && option) {
        const bounds = list.getBoundingClientRect()
        const row = option.getBoundingClientRect()
        if (row.top < bounds.top) list.scrollTop += row.top - bounds.top
        else if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom
      }
    } else if (event.key === 'Enter' && activeAction) {
      event.preventDefault()
      run(activeAction)
    }
  }

  return (
    <div className="flex min-h-0 flex-col bg-[var(--elevated)] font-sans text-[var(--ink)]">
      <h2 id="command-palette-title" className="sr-only">Command palette</h2>
      <div className="flex shrink-0 items-center gap-3 border-b border-[var(--hairline)] px-4 py-2 focus-within:border-[var(--accent)]">
        <Search className="size-4 shrink-0 text-[var(--accent-fg)]" aria-hidden="true" />
        <input
          data-initial-focus
          role="combobox"
          aria-label="Search commands"
          aria-controls={listId}
          aria-expanded={results.length > 0}
          aria-autocomplete="list"
          aria-activedescendant={activeAction ? optionId(activeAction) : undefined}
          name="command"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={event => {
            setQuery(event.target.value)
            setSelected(0)
            if (listRef.current) listRef.current.scrollTop = 0
          }}
          onKeyDown={handleKeys}
          placeholder="Jump to a section…"
          className="min-w-0 flex-1 bg-transparent px-1 py-2 text-base placeholder:text-[var(--muted)] focus-visible:outline-offset-1"
        />
        <button
          type="button"
          aria-label="Close command palette"
          className="grid size-9 shrink-0 place-items-center text-[var(--muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          onClick={() => { if (!closing) onClose() }}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label="Commands"
        hidden={!results.length}
        className="min-h-0 max-h-[min(34rem,70dvh)] overflow-y-auto overscroll-contain p-2"
        data-lenis-prevent
      >
        {visibleGroups.map(group => (
          <div key={group.label} role="group" aria-label={group.label} className="border-t border-[var(--hairline)] py-1.5 first:border-t-0 first:pt-0">
            <div aria-hidden="true" className="px-3 pt-2 pb-1 font-mono text-[10px] font-medium tracking-[0.12em] text-[var(--muted)] uppercase">
              {group.label}
            </div>
            {group.actions.map(action => (
              <button
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={action === activeAction}
                aria-keyshortcuts={action.shortcut}
                key={action.id}
                id={optionId(action)}
                data-cursor={action.id === 'sound' ? 'SOUND' : undefined}
                onMouseDown={event => event.preventDefault()}
                onMouseMove={() => { if (action !== activeAction) setSelected(results.indexOf(action)) }}
                onClick={() => run(action)}
                className="flex min-h-10 w-full cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 border-l-2 border-transparent px-3 py-2 text-left text-sm aria-selected:border-[var(--accent)] aria-selected:bg-[color-mix(in_srgb,var(--accent)_9%,var(--elevated))]"
              >
                <span>{action.label}</span>
                {(action.detail || action.shortcut) && (
                  <span className="ml-auto flex items-center gap-2.5 font-mono text-[11px] text-[var(--muted)]">
                    {action.detail}
                    {action.shortcut && <kbd aria-hidden="true" className="inline-grid min-h-5 min-w-5 place-items-center rounded-xs border border-[var(--hairline)] px-1">{action.shortcut}</kbd>}
                  </span>
                )}
              </button>
            ))}
          </div>
        ))}
      </div>
      <p role="status" className={results.length ? 'sr-only' : 'px-5 py-4 text-sm text-[var(--muted)]'}>
        {results.length ? '' : 'No matching commands.'}
      </p>

      <div className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 border-t border-[var(--hairline)] px-5 py-3 font-mono text-[11px] text-[var(--muted)]">
        <span className="flex items-center gap-1">
          <ArrowUp className="size-3" aria-hidden="true" />
          <ArrowDown className="size-3" aria-hidden="true" />
          Navigate
        </span>
        <span className="flex items-center gap-1">
          <CornerDownLeft className="size-3" aria-hidden="true" />
          Run
        </span>
        <span><kbd>Esc</kbd> Close</span>
      </div>
    </div>
  )
}
