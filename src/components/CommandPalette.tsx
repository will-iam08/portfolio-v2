import { useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, CornerDownLeft, Search, X } from 'lucide-react'
import { profile } from '@/data/portfolio'
import type { Film, Project, Theme } from '@/types/portfolio'

type CommandPaletteProps = {
  closing?: boolean
  onClose: () => void
  theme: Theme
  projects: Project[]
  films: Film[]
  onSelectProject: (project: Project) => void
  onSelectFilm: (film: Film) => void
  onNavigate: (sectionId: string) => void
  onToggleTheme: () => void
  onCopyEmail: (address?: string) => void
}

const sections = [
  { id: 'intro', title: 'Intro', keywords: 'manifesto' },
  { id: 'showcase', title: 'MotionTrack', keywords: 'showcase 3D wearable' },
  { id: 'projects', title: 'Projects', keywords: 'work case studies' },
  { id: 'theatre', title: 'Theatre', keywords: 'theater cinema movies film' },
  { id: 'about', title: 'About', keywords: 'experience awards hobbies' },
  { id: 'contact', title: 'Contact', keywords: 'email get in touch' },
]

type Action = { id: string; label: string; keywords: string; detail?: string; run: () => void }

export function CommandPalette({
  closing = false, theme, projects, films, onClose, onNavigate, onSelectProject, onSelectFilm,
  onToggleTheme, onCopyEmail,
}: CommandPaletteProps) {
  const listId = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)

  const actions: Action[] = [
    ...sections.map(({ id, title, keywords }) => ({
      id: `section-${id}`,
      label: `Jump to ${title}`,
      keywords: `navigate ${keywords}`,
      run: () => onNavigate(id),
    })),
    ...projects.map(project => ({
      id: project.id,
      label: project.title,
      keywords: `open project ${project.tagline} ${project.stack.join(' ')}`,
      detail: 'Case study',
      run: () => onSelectProject(project),
    })),
    ...films.map(film => ({
      id: film.id,
      label: film.title,
      keywords: `open film movie ${film.director} ${film.tags.join(' ')}`,
      detail: `${film.year} · Film`,
      run: () => onSelectFilm(film),
    })),
    {
      id: 'theme',
      label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      keywords: 'toggle light dark theme mode',
      run: onToggleTheme,
    },
    {
      id: 'email-school',
      label: 'Copy UWaterloo email',
      keywords: 'school university waterloo',
      detail: profile.email,
      run: () => onCopyEmail(profile.email),
    },
    {
      id: 'email-work',
      label: 'Copy work email',
      keywords: 'gmail',
      detail: profile.workEmail,
      run: () => onCopyEmail(profile.workEmail),
    },
    ...[
      { id: 'github', label: 'Open GitHub', href: profile.githubUrl },
      { id: 'linkedin', label: 'Open LinkedIn', href: profile.linkedinUrl },
      { id: 'resume', label: 'Open résumé PDF', href: profile.resumePdf },
    ].map(({ id, label, href }) => ({
      id, label,
      keywords: `${id} ${href}`,
      run: () => window.open(href, '_blank', 'noopener,noreferrer'),
    })),
  ]

  const terms = query.toLowerCase().trim().split(/\s+/)
  const results = actions.filter(action => {
    const text = `${action.label} ${action.keywords} ${action.detail ?? ''}`.toLowerCase()
    return terms.every(term => text.includes(term))
  })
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
      const option = list?.children[next]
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
          placeholder="Search commands, projects, or films…"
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
        className="min-h-0 max-h-96 overflow-y-auto overscroll-contain p-2"
        data-lenis-prevent
      >
        {results.map((action, index) => (
          <button
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={index === active}
            key={action.id}
            id={optionId(action)}
            onMouseDown={event => event.preventDefault()}
            onMouseMove={() => { if (index !== active) setSelected(index) }}
            onClick={() => run(action)}
            className="flex min-h-10 w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 border-l-2 border-transparent px-3 py-2 text-left text-sm aria-selected:border-[var(--accent)] aria-selected:bg-[color-mix(in_srgb,var(--accent)_9%,var(--elevated))]"
          >
            <span>{action.label}</span>
            {action.detail && <span className="font-mono text-[11px] text-[var(--muted)]">{action.detail}</span>}
          </button>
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
