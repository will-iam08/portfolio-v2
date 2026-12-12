import type { Ownership } from '@/types/portfolio'

/** The spread gets a short first-person note. The case study and role include the work list. */
export function OwnershipNote({ ownership, preview }: { ownership: Ownership; preview?: string }) {
  return (
    <div className="border-l border-accent pl-4 sm:pl-5">
      <p className="font-mono text-[11px] leading-relaxed font-medium tracking-[0.1em] text-accent-fg uppercase">
        {ownership.label}
      </p>
      <p className="mt-2.5 max-w-[64ch] text-pretty text-[15px] leading-[1.7] text-ink">
        {preview ?? ownership.summary}
      </p>
      {!preview && ownership.deliverables.length > 0 && (
        <ul role="list" className="mt-4 grid gap-x-7 gap-y-2.5 border-t border-hairline pt-4 sm:grid-cols-2">
          {ownership.deliverables.map(item => (
            <li key={item} className="flex gap-2.5 text-pretty text-[13.5px] leading-relaxed text-ink/90">
              <span aria-hidden="true" className="mt-[0.8em] h-px w-3 shrink-0 bg-accent" />
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
