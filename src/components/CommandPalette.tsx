import { useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, CornerDownLeft, Search, X } from 'lucide-react'
import { profile, t } from '@/data/portfolio'
import type { Locale, Project, Theme } from '@/types/portfolio'

type CommandPaletteProps = {
  closing?: boolean
  onClose: () => void
  locale: Locale
  theme: Theme
  projects: Project[]
  onSelectProject: (project: Project) => void
  onNavigate: (sectionId: string) => void
  onToggleTheme: () => void
  onToggleLocale: () => void
  onCopyEmail: (address?: string) => void
}

const sections = [
  { id: 'showcase', label: { en: 'Jump to Showcase', zh: '前往精选展示' } },
  { id: 'projects', label: { en: 'Jump to Projects', zh: '前往项目' } },
  { id: 'about', label: { en: 'Jump to About', zh: '前往关于我' } },
  { id: 'contact', label: { en: 'Jump to Contact', zh: '前往联系方式' } },
]

type Action = { id: string; label: string; keywords: string; detail?: string; run: () => void }

export function CommandPalette({
  closing = false, locale, theme, projects, onClose, onNavigate, onSelectProject,
  onToggleTheme, onToggleLocale, onCopyEmail,
}: CommandPaletteProps) {
  const zh = locale === 'zh'
  const listId = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)

  const actions: Action[] = [
    ...sections.map(section => ({
      id: section.id,
      label: t(section.label, locale),
      keywords: `${section.label.en} ${section.label.zh}`,
      run: () => onNavigate(section.id),
    })),
    ...projects.map(project => ({
      id: project.id,
      label: t(project.shortTitle, locale),
      keywords: `${project.title.en} ${project.title.zh} ${project.stack.map(skill => t(skill, locale)).join(' ')}`,
      detail: zh ? '项目详情' : 'Case study',
      run: () => onSelectProject(project),
    })),
    {
      id: 'theme',
      label: theme === 'dark'
        ? (zh ? '切换到浅色主题' : 'Switch to light theme')
        : (zh ? '切换到深色主题' : 'Switch to dark theme'),
      keywords: 'toggle light dark theme 主题',
      run: onToggleTheme,
    },
    {
      id: 'locale',
      label: zh ? '切换到英语' : 'Switch to Simplified Chinese',
      keywords: 'switch language locale english chinese 语言 中文',
      run: onToggleLocale,
    },
    {
      id: 'email-school',
      label: zh ? '复制学校邮箱' : 'Copy UWaterloo email',
      keywords: 'email copy school uwaterloo 邮箱 学校',
      detail: profile.email,
      run: () => onCopyEmail(profile.email),
    },
    {
      id: 'email-work',
      label: zh ? '复制工作邮箱' : 'Copy work email',
      keywords: 'email copy work gmail 邮箱 工作',
      detail: profile.workEmail,
      run: () => onCopyEmail(profile.workEmail),
    },
    ...[
      { id: 'github', label: zh ? '打开 GitHub' : 'Open GitHub', href: profile.githubUrl },
      { id: 'linkedin', label: zh ? '打开 LinkedIn' : 'Open LinkedIn', href: profile.linkedinUrl },
      { id: 'resume', label: zh ? '打开简历 PDF' : 'Open résumé PDF', href: profile.resumePdf },
    ].map(({ id, label, href }) => ({
      id, label,
      keywords: `${id} ${href}`,
      run: () => window.open(href, '_blank', 'noopener,noreferrer'),
    })),
  ]

  const terms = query.toLocaleLowerCase().trim().split(/\s+/)
  const results = actions.filter(action => {
    const text = `${action.label} ${action.keywords} ${action.detail ?? ''}`.toLocaleLowerCase()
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
    <div className="flex min-h-0 flex-col">
      <h2 id="command-palette-title" className="sr-only">{zh ? '命令面板' : 'Command palette'}</h2>
      <div className="flex shrink-0 items-center gap-3 border-b border-hairline px-4 py-2 focus-within:border-accent-fg">
        <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
        <input
          data-initial-focus
          role="combobox"
          aria-label={zh ? '搜索命令' : 'Search commands'}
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
          placeholder={zh ? '搜索命令或项目…' : 'Search commands or projects…'}
          className="min-w-0 flex-1 rounded-sm bg-transparent px-1 py-2 text-base placeholder:text-muted focus-visible:outline-offset-1"
        />
        <button
          type="button"
          aria-label={zh ? '关闭命令面板' : 'Close command palette'}
          className="grid size-9 shrink-0 place-items-center rounded-md text-muted hover:bg-paper hover:text-ink"
          onClick={() => { if (!closing) onClose() }}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={zh ? '命令' : 'Commands'}
        hidden={!results.length}
        className="scrollbar-quiet min-h-0 max-h-96 overflow-y-auto overscroll-contain p-2"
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
            onMouseMove={() => setSelected(index)}
            onClick={() => run(action)}
            className={`flex min-h-10 cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 border-l-2 px-3 py-2 text-left text-sm ${
              index === active ? 'border-accent-fg bg-accent/10' : 'border-transparent'
            }`}
          >
            <span>{action.label}</span>
            {action.detail && <span className="text-xs text-muted">{action.detail}</span>}
          </button>
        ))}
      </div>
      <p role="status" className={results.length ? 'sr-only' : 'px-5 py-4 text-sm text-muted'}>
        {results.length ? '' : (zh ? '没有匹配的命令。' : 'No matching commands.')}
      </p>

      <div className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 border-t border-hairline px-5 py-3 font-mono text-xs text-muted">
        <span className="flex items-center gap-1">
          <ArrowUp className="size-3" aria-hidden="true" />
          <ArrowDown className="size-3" aria-hidden="true" />
          {zh ? '浏览' : 'Navigate'}
        </span>
        <span className="flex items-center gap-1">
          <CornerDownLeft className="size-3" aria-hidden="true" />
          {zh ? '执行' : 'Run'}
        </span>
        <span><kbd>Esc</kbd> {zh ? '关闭' : 'Close'}</span>
      </div>
    </div>
  )
}
