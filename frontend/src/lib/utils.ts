import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/* ------------------------------------------------------------------ dates */
export function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function relativeTime(value?: string | null): string {
  if (!value) return '—'
  const then = new Date(value).getTime()
  if (Number.isNaN(then)) return '—'
  const diff = Date.now() - then
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.round(days / 30)
  if (months < 12) return `${months}mo ago`
  return `${Math.round(months / 12)}y ago`
}

export function daysAgo(value?: string | null): number | null {
  if (!value) return null
  const then = new Date(value).getTime()
  if (Number.isNaN(then)) return null
  return Math.max(0, Math.floor((Date.now() - then) / 86400000))
}

/* ---------------------------------------------------------------- numbers */
export function formatNumber(value?: number | null, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits })
}

export function formatPercent(value?: number | null, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `${value.toFixed(digits)}%`
}

export function formatMonthLabel(label: string): string {
  const [year, month] = label.split('-')
  if (!year || !month) return label
  const date = new Date(Number(year), Number(month) - 1, 1)
  return date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
}

/* ------------------------------------------------------------ taxonomy UI */
export const STATUS_STYLES: Record<string, { dot: string; text: string; bg: string; border: string }> = {
  Open: { dot: 'bg-sky-400', text: 'text-sky-600 dark:text-sky-300', bg: 'bg-sky-500/10', border: 'border-sky-500/25' },
  'Under Review': {
    dot: 'bg-amber-400',
    text: 'text-amber-600 dark:text-amber-300',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/25',
  },
  'In Progress': {
    dot: 'bg-indigo-400',
    text: 'text-indigo-600 dark:text-indigo-300',
    bg: 'bg-indigo-500/10',
    border: 'border-indigo-500/25',
  },
  Resolved: {
    dot: 'bg-emerald-400',
    text: 'text-emerald-600 dark:text-emerald-300',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
  },
  Reopened: {
    dot: 'bg-rose-400',
    text: 'text-rose-600 dark:text-rose-300',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/25',
  },
}

export const PRIORITY_STYLES: Record<string, { text: string; bg: string; border: string }> = {
  Low: { text: 'text-slate-600 dark:text-slate-300', bg: 'bg-slate-500/10', border: 'border-slate-500/25' },
  Medium: { text: 'text-cyan-600 dark:text-cyan-300', bg: 'bg-cyan-500/10', border: 'border-cyan-500/25' },
  High: { text: 'text-orange-600 dark:text-orange-300', bg: 'bg-orange-500/10', border: 'border-orange-500/25' },
  Critical: { text: 'text-rose-600 dark:text-rose-300', bg: 'bg-rose-500/10', border: 'border-rose-500/25' },
}

export const CATEGORY_COLORS: Record<string, string> = {
  'Water Supply': '#22d3ee',
  Electricity: '#fbbf24',
  Roads: '#818cf8',
  Sanitation: '#34d399',
  Healthcare: '#f472b6',
  'Public Distribution': '#a78bfa',
}

export const CHART_SERIES_COLORS = ['#6366f1', '#22d3ee', '#8b5cf6', '#34d399', '#fbbf24', '#f472b6']

export function statusStyle(status: string) {
  return STATUS_STYLES[status] ?? STATUS_STYLES.Open
}

export function priorityStyle(priority: string) {
  return PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.Medium
}

export function categoryColor(category: string): string {
  return CATEGORY_COLORS[category] ?? '#8b5cf6'
}

export function initials(name?: string | null): string {
  if (!name) return 'GI'
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function titleCase(value: string): string {
  return value.replace(/\b\w/g, (c) => c.toUpperCase())
}
