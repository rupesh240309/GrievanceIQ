import { cn, priorityStyle, statusStyle } from '@/lib/utils'

export function StatusChip({ status, className }: { status: string; className?: string }) {
  const style = statusStyle(status)
  return (
    <span
      className={cn(
        'chip border',
        style.bg,
        style.border,
        style.text,
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', style.dot)} />
      {status}
    </span>
  )
}

export function PriorityChip({ priority, className }: { priority: string; className?: string }) {
  const style = priorityStyle(priority)
  return (
    <span className={cn('chip border', style.bg, style.border, style.text, className)}>
      {priority}
    </span>
  )
}

export function CategoryDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  )
}

export function SyntheticBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'chip border border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-300',
        className,
      )}
      title="Synthetic demonstration record — not a real citizen grievance"
    >
      Synthetic
    </span>
  )
}

export function Tag({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border border-[color:var(--border-strong)] bg-[color:var(--surface-sunken)] px-1.5 py-0.5 text-[0.68rem] font-medium text-muted',
        className,
      )}
    >
      {children}
    </span>
  )
}
