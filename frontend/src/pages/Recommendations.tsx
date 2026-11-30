import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleSlash,
  ClipboardCheck,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react'
import { api, type Recommendation } from '@/lib/api'
import { useApi } from '@/lib/hooks'
import { useApiErrorToast, useToast } from '@/context/ToastContext'
import { PageHeader } from '@/components/layout/Shell'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeading } from '@/components/ui/Card'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/Skeleton'
import { PriorityChip } from '@/components/ui/Chips'
import { cn, formatNumber, formatPercent, relativeTime } from '@/lib/utils'

const STATUS_TABS = ['All', 'Proposed', 'Accepted', 'In Progress', 'Completed', 'Rejected']

const ACTION_STATUS_STYLE: Record<string, string> = {
  Proposed: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  Accepted: 'border-brand-500/30 bg-brand-500/10 text-brand-600 dark:text-brand-300',
  'In Progress': 'border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300',
  Completed: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300',
  Rejected: 'border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-300',
}

export default function Recommendations() {
  const toast = useToast()
  const showError = useApiErrorToast()
  const [tab, setTab] = useState('All')
  const [expanded, setExpanded] = useState<number | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [generating, setGenerating] = useState(false)
  const [noteDraft, setNoteDraft] = useState<Record<number, string>>({})

  const list = useApi<Recommendation[]>(() => api.recommendations({ ensure: false }), [])
  const stats = useApi(() => api.recommendationStats(), [])

  const items = list.data ?? []
  const filtered = useMemo(() => (tab === 'All' ? items : items.filter((item) => item.status === tab)), [items, tab])

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: items.length }
    for (const item of items) map[item.status] = (map[item.status] ?? 0) + 1
    return map
  }, [items])

  async function generate() {
    setGenerating(true)
    try {
      const created = await api.generateRecommendations()
      toast.success(
        created.length ? `${created.length} new recommendation(s)` : 'Board is up to date',
        created.length
          ? 'Derived from the current root-cause evidence.'
          : 'No new recurring issue crossed the evidence minimum.',
      )
      list.refetch()
      stats.refetch()
    } catch (err) {
      showError(err, 'Could not generate recommendations')
    } finally {
      setGenerating(false)
    }
  }

  async function setStatus(item: Recommendation, status: string) {
    setBusy(item.id)
    try {
      await api.reviewRecommendation(item.id, {
        status,
        review_note: noteDraft[item.id] || undefined,
      })
      toast.success(`Marked ${status.toLowerCase()}`, item.title.slice(0, 60))
      list.refetch()
      stats.refetch()
    } catch (err) {
      showError(err, 'Could not update the recommendation')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Preventive action board"
        title="From recurring issue to owned action"
        description="Each recommendation carries its evidence, an accountable department, an investigation priority and an expected outcome. Officers accept, reject or track it — every decision is attributed and audited."
        icon={<Lightbulb className="size-[1.1rem]" />}
        actions={
          <>
            <Button variant="ghost" size="sm" icon={<RefreshCw className={cn('size-3.5', list.loading && 'animate-spin')} />} onClick={() => { list.refetch(); stats.refetch() }}>
              Refresh
            </Button>
            <Button size="sm" icon={<Sparkles className="size-3.5" />} loading={generating} onClick={generate}>
              Generate from evidence
            </Button>
          </>
        }
      />

      {/* stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total actions', value: stats.data?.total ?? items.length, icon: ClipboardCheck, tone: '#6366f1' },
          { label: 'Accepted', value: stats.data?.accepted ?? 0, icon: Check, tone: '#818cf8' },
          { label: 'In progress', value: stats.data?.by_status?.['In Progress'] ?? 0, icon: TrendingUp, tone: '#22d3ee' },
          { label: 'Completed', value: stats.data?.completed ?? 0, icon: CheckCircle2, tone: '#34d399' },
        ].map((item, index) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="card flex items-center gap-3 p-4"
          >
            <span className="grid size-9 place-items-center rounded-xl border" style={{ color: item.tone, borderColor: `${item.tone}33`, background: `${item.tone}14` }}>
              <item.icon className="size-4" />
            </span>
            <div>
              <p className="text-[0.64rem] font-semibold uppercase tracking-[0.09em] text-faint">{item.label}</p>
              <p className="text-lg font-semibold leading-tight">{formatNumber(item.value)}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* tabs */}
      <div className="flex flex-wrap gap-1">
        {STATUS_TABS.map((name) => (
          <button
            key={name}
            onClick={() => setTab(name)}
            className={cn(
              'chip h-8 border px-3 transition',
              tab === name
                ? 'border-brand-500/45 bg-brand-500/12 text-brand-600 dark:text-brand-300'
                : 'border-[color:var(--border)] text-muted hover:border-[color:var(--border-strong)]',
            )}
          >
            {name}
            <span className="mono opacity-60">{counts[name] ?? 0}</span>
          </button>
        ))}
      </div>

      {list.loading && !list.data ? (
        <ListSkeleton rows={4} />
      ) : list.error ? (
        <ErrorState message={list.error.message} onRetry={list.refetch} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<AlertCircle className="size-5" />}
          title={items.length === 0 ? 'No recommendations yet' : `No ${tab.toLowerCase()} actions`}
          description={
            items.length === 0
              ? 'Use “Generate from evidence” to derive recommendations from the current recurring-issue analysis.'
              : 'Switch tabs to see actions in another state.'
          }
          action={
            items.length === 0 ? (
              <Button size="sm" icon={<Sparkles className="size-3.5" />} loading={generating} onClick={generate}>
                Generate from evidence
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item, index) => {
            const open = expanded === item.id
            const strength = Math.round(item.evidence_strength * 100)
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index * 0.04, 0.25) }}
              >
                <Card padding="lg" className={cn('transition', open && 'border-brand-500/35')}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn('chip border', ACTION_STATUS_STYLE[item.status] ?? ACTION_STATUS_STYLE.Proposed)}>
                          {item.status}
                        </span>
                        <PriorityChip priority={item.investigation_priority} />
                        <span className="text-[0.68rem] text-muted">{item.category} · {item.district}</span>
                      </div>
                      <h3 className="mt-2 text-[0.9rem] font-semibold leading-snug">{item.title}</h3>
                      <p className="mt-1 text-[0.78rem] leading-relaxed text-muted">{item.preventive_action}</p>
                    </div>
                    <div className="w-full shrink-0 sm:w-36">
                      <div className="flex items-center justify-between text-[0.64rem]">
                        <span className="font-semibold uppercase tracking-[0.08em] text-faint">Evidence</span>
                        <span className="mono font-semibold" style={{ color: strength >= 60 ? '#34d399' : strength >= 40 ? '#fbbf24' : '#94a3b8' }}>
                          {strength}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color:var(--surface-sunken)]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${strength}%` }}
                          transition={{ duration: 0.8 }}
                          className="h-full rounded-full bg-gradient-to-r from-brand-500 to-cyan-400"
                        />
                      </div>
                      <button onClick={() => setExpanded(open ? null : item.id)} className="btn btn-ghost btn-sm mt-2 w-full">
                        {open ? 'Hide' : 'Details'} <ChevronDown className={cn('size-3 transition', open && 'rotate-180')} />
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-3 grid gap-3 border-t border-[color:var(--border)] pt-3 lg:grid-cols-2">
                          <div>
                            <p className="text-[0.64rem] font-semibold uppercase tracking-[0.08em] text-faint">Supporting evidence</p>
                            <div className="mt-1.5 space-y-1">
                              {(item.evidence ?? []).map((evidence) => (
                                <div key={evidence.label} className="flex items-center gap-2 rounded-md border border-[color:var(--border)] px-2 py-1">
                                  <span className="min-w-0 flex-1 truncate text-[0.72rem]">{evidence.label}</span>
                                  <span className="mono shrink-0 text-[0.68rem] font-semibold">{String(evidence.value)}</span>
                                </div>
                              ))}
                              {(item.evidence ?? []).length === 0 && <p className="text-[0.72rem] text-muted">No evidence rows stored.</p>}
                            </div>
                          </div>
                          <div>
                            <p className="text-[0.64rem] font-semibold uppercase tracking-[0.08em] text-faint">Responsible department</p>
                            <p className="mt-1 text-[0.78rem] font-medium">{item.department}</p>

                            <p className="mt-3 flex items-center gap-1.5 text-[0.64rem] font-semibold uppercase tracking-[0.08em] text-faint">
                              <Target className="size-2.5" /> Expected outcome
                            </p>
                            <p className="mt-1 text-[0.74rem] leading-relaxed text-muted">{item.expected_outcome}</p>

                            {item.review_note && (
                              <>
                                <p className="mt-3 text-[0.64rem] font-semibold uppercase tracking-[0.08em] text-faint">Review note</p>
                                <p className="mt-1 text-[0.74rem] leading-relaxed text-muted">{item.review_note}</p>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <input
                            className="input h-8 min-w-[12rem] flex-1 text-[0.75rem]"
                            placeholder="Optional review note (why accepted / rejected)…"
                            value={noteDraft[item.id] ?? ''}
                            onChange={(e) => setNoteDraft((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            maxLength={1000}
                          />
                          {busy === item.id ? (
                            <span className="flex items-center gap-1.5 text-[0.72rem] text-muted">
                              <Loader2 className="size-3.5 animate-spin" /> Saving…
                            </span>
                          ) : (
                            <>
                              <button className="btn btn-ghost btn-sm" onClick={() => setStatus(item, 'Accepted')}>
                                <Check className="size-3" /> Accept
                              </button>
                              <button className="btn btn-ghost btn-sm" onClick={() => setStatus(item, 'In Progress')}>
                                <TrendingUp className="size-3" /> Track
                              </button>
                              <button className="btn btn-ghost btn-sm" onClick={() => setStatus(item, 'Completed')}>
                                <CheckCircle2 className="size-3" /> Complete
                              </button>
                              <button className="btn btn-subtle btn-sm" onClick={() => setStatus(item, 'Rejected')}>
                                <CircleSlash className="size-3" /> Reject
                              </button>
                            </>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[color:var(--border)] pt-2 text-[0.64rem] text-faint">
                    <span>Created {relativeTime(item.created_at)}</span>
                    {item.complaint_id && (
                      <a href={`/app/complaints/${item.complaint_id}`} className="flex items-center gap-1 hover:text-brand-500">
                        Source complaint <ArrowRight className="size-2.5" />
                      </a>
                    )}
                    <span className="ml-auto">Updated {relativeTime(item.updated_at)}</span>
                  </div>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
