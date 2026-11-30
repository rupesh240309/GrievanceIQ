import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertTriangle,
  ChevronDown,
  CircleHelp,
  FlaskConical,
  GitBranch,
  Lightbulb,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldQuestion,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { api, type RootCause } from '@/lib/api'
import { useApi } from '@/lib/hooks'
import { useToast, useApiErrorToast } from '@/context/ToastContext'
import { PageHeader } from '@/components/layout/Shell'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeading } from '@/components/ui/Card'
import { RootCauseGraph } from '@/components/RootCauseGraph'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/Skeleton'
import { StatusChip } from '@/components/ui/Chips'
import { cn, formatNumber, formatPercent } from '@/lib/utils'

const DISTRICTS = ['', 'Bhopal', 'Indore', 'Jabalpur', 'Chhindwara', 'Seoni']
const CATEGORIES = ['', 'Water Supply', 'Electricity', 'Roads', 'Sanitation', 'Healthcare', 'Public Distribution']

export default function RootCauses() {
  const toast = useToast()
  const showError = useApiErrorToast()
  const [district, setDistrict] = useState('')
  const [category, setCategory] = useState('')
  const [minSupport, setMinSupport] = useState(3)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [creatingFor, setCreatingFor] = useState<string | null>(null)

  const data = useApi<RootCause[]>(
    () => api.rootCauses({ district: district || undefined, category: category || undefined, min_support: minSupport, limit: 20 }),
    [district, category, minSupport],
  )

  const issues = data.data ?? []

  async function proposeAction(issue: RootCause) {
    const complaintId = issue.supporting_complaints[0]?.id
    if (!complaintId) return
    setCreatingFor(issue.issue_key)
    try {
      await api.createRecommendation({ complaint_id: complaintId, investigation_priority: undefined })
      toast.success('Recommendation proposed', 'It now appears on the preventive action board for review.')
    } catch (err) {
      showError(err, 'Could not create the recommendation')
    } finally {
      setCreatingFor(null)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Root-cause laboratory"
        title="Evidence first. Hypotheses second. Never assumptions."
        description="Groups complaints that share a district, category and locality, measures how strong the pattern is, then proposes labelled hypotheses. Correlations are always presented as hypotheses — never as confirmed causes."
        icon={<FlaskConical className="size-[1.1rem]" />}
        actions={
          <>
            <select className="input h-9 w-auto text-[0.78rem]" value={district} onChange={(e) => setDistrict(e.target.value)} aria-label="District">
              {DISTRICTS.map((name) => <option key={name || 'all'} value={name}>{name || 'All districts'}</option>)}
            </select>
            <select className="input h-9 w-auto text-[0.78rem]" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
              {CATEGORIES.map((name) => <option key={name || 'all'} value={name}>{name || 'All categories'}</option>)}
            </select>
            <Button variant="ghost" size="sm" icon={<RefreshCw className={cn('size-3.5', data.loading && 'animate-spin')} />} onClick={data.refetch}>
              Recompute
            </Button>
          </>
        }
      />

      {/* method strip */}
      <Card padding="sm" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.7rem] text-muted">
        <span className="flex items-center gap-1.5"><GitBranch className="size-3 text-brand-500" /> Grouping: district × category × locality</span>
        <span className="flex items-center gap-1.5"><Sparkles className="size-3 text-cyan-500" /> Cohesion from TF-IDF cosine clustering</span>
        <span className="flex items-center gap-1.5"><ShieldQuestion className="size-3 text-amber-500" /> Minimum support:
          <select
            className="ml-1 rounded border border-[color:var(--border-strong)] bg-transparent px-1 py-0.5 text-[0.68rem]"
            value={minSupport}
            onChange={(e) => setMinSupport(Number(e.target.value))}
          >
            {[2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} complaints</option>)}
          </select>
        </span>
      </Card>

      {data.loading && !data.data ? (
        <ListSkeleton rows={4} />
      ) : data.error ? (
        <ErrorState message={data.error.message} onRetry={data.refetch} />
      ) : issues.length === 0 ? (
        <EmptyState
          icon={<CircleHelp className="size-5" />}
          title="No recurring issue meets the evidence minimum"
          description="Lower the minimum support, widen the filters, or log more complaints. The lab only reports patterns it can actually support with records."
        />
      ) : (
        <div className="space-y-3">
          {issues.map((issue, index) => {
            const open = expanded === issue.issue_key
            const strength = Math.round(issue.evidence_strength * 100)
            return (
              <motion.div
                key={issue.issue_key}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index * 0.05, 0.3) }}
              >
                <Card padding="lg" className={cn('transition', open && 'border-brand-500/35')}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="chip border border-brand-500/25 bg-brand-500/10 text-brand-600 dark:text-brand-300">
                          {issue.category}
                        </span>
                        <span className="flex items-center gap-1 text-[0.7rem] text-muted">
                          <MapPin className="size-2.5" /> {issue.locality ?? 'District-wide'} · {issue.district}
                        </span>
                        <span
                          className={cn(
                            'chip border',
                            issue.trend === 'rising'
                              ? 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                              : issue.trend === 'falling'
                                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                                : 'border-slate-500/25 bg-slate-500/10 text-slate-600 dark:text-slate-300',
                          )}
                        >
                          {issue.trend === 'rising' ? <TrendingUp className="size-2.5" /> : <TrendingDown className="size-2.5" />}
                          {issue.trend} {issue.trend_delta >= 0 ? '+' : ''}{issue.trend_delta.toFixed(2)}
                        </span>
                      </div>
                      <h3 className="mt-2 text-[0.95rem] font-semibold leading-snug">{issue.title}</h3>
                      <p className="mt-1 text-[0.72rem] text-muted">
                        {formatNumber(issue.complaint_count)} linked complaints · {formatNumber(issue.reopened_count)} reopened ·{' '}
                        {issue.similarity_cluster_size > 0 ? `${issue.similarity_cluster_size}-member similarity cluster` : 'below cluster size'} ·{' '}
                        {issue.window_days}d span
                      </p>
                    </div>

                    <div className="w-full shrink-0 sm:w-44">
                      <div className="flex items-center justify-between text-[0.66rem]">
                        <span className="font-semibold uppercase tracking-[0.08em] text-faint">Evidence</span>
                        <span className="mono font-semibold" style={{ color: strength >= 60 ? '#34d399' : strength >= 40 ? '#fbbf24' : '#94a3b8' }}>
                          {strength}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color:var(--surface-sunken)]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${strength}%` }}
                          transition={{ duration: 0.9, ease: 'easeOut' }}
                          className="h-full rounded-full"
                          style={{
                            background:
                              strength >= 60
                                ? 'linear-gradient(90deg,#22d3ee,#34d399)'
                                : strength >= 40
                                  ? 'linear-gradient(90deg,#6366f1,#fbbf24)'
                                  : 'linear-gradient(90deg,#475569,#94a3b8)',
                          }}
                        />
                      </div>
                      <button
                        onClick={() => setExpanded(open ? null : issue.issue_key)}
                        className="btn btn-ghost btn-sm mt-2 w-full"
                      >
                        {open ? 'Hide evidence' : 'Inspect evidence'}
                        <ChevronDown className={cn('size-3 transition', open && 'rotate-180')} />
                      </button>
                    </div>
                  </div>

                  {/* primary hypothesis teaser */}
                  <div className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/[0.05] p-3">
                    <div className="flex items-start gap-2">
                      <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                      <div className="min-w-0">
                        <p className="text-[0.66rem] font-semibold uppercase tracking-[0.08em] text-amber-600 dark:text-amber-300">
                          Lead hypothesis · {issue.hypotheses[0]?.labels ?? 'Hypothesis'}
                        </p>
                        <p className="mt-1 text-[0.8rem] font-medium">{issue.hypotheses[0]?.cause}</p>
                        <p className="mt-1 text-[0.72rem] leading-relaxed text-muted">{issue.hypotheses[0]?.detail}</p>
                      </div>
                      <span className="mono ml-auto shrink-0 text-[0.7rem] font-semibold text-amber-600 dark:text-amber-300">
                        {Math.round((issue.hypotheses[0]?.confidence ?? 0) * 100)}% support
                      </span>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
                          <div>
                            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">Evidence ledger</p>
                            <div className="mt-2 space-y-1.5">
                              {issue.evidence.map((item) => (
                                <div key={item.label} className="flex items-center gap-2 rounded-md border border-[color:var(--border)] px-2.5 py-1.5">
                                  <span className="min-w-0 flex-1 truncate text-[0.74rem]">{item.label}</span>
                                  <span className="mono shrink-0 text-[0.72rem] font-semibold">{String(item.value)}</span>
                                  <span className="shrink-0 text-[0.58rem] uppercase tracking-wide text-faint">{item.weight}</span>
                                </div>
                              ))}
                            </div>

                            <p className="mt-4 text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">
                              All hypotheses ({issue.hypotheses.length})
                            </p>
                            <div className="mt-2 space-y-2">
                              {issue.hypotheses.map((hypothesis) => (
                                <div key={hypothesis.cause} className="rounded-md border border-[color:var(--border)] p-2.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-[0.76rem] font-medium">{hypothesis.cause}</p>
                                    <span className="mono shrink-0 text-[0.66rem] text-amber-600 dark:text-amber-300">
                                      {Math.round(hypothesis.confidence * 100)}%
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[0.7rem] leading-relaxed text-muted">{hypothesis.detail}</p>
                                  <p className="mt-1.5 flex gap-1.5 text-[0.68rem] leading-relaxed text-brand-600 dark:text-brand-400">
                                    <FlaskConical className="mt-0.5 size-2.5 shrink-0" />
                                    {hypothesis.investigation}
                                  </p>
                                </div>
                              ))}
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                icon={<Lightbulb className="size-3.5" />}
                                loading={creatingFor === issue.issue_key}
                                onClick={() => proposeAction(issue)}
                              >
                                Propose preventive action
                              </Button>
                              <Link to={`/app/complaints?district=${encodeURIComponent(issue.district)}&category=${encodeURIComponent(issue.category)}`} className="btn btn-ghost btn-sm">
                                View complaint records
                              </Link>
                            </div>
                          </div>

                          <div>
                            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">Relationship graph</p>
                            <RootCauseGraph nodes={issue.graph.nodes} edges={issue.graph.edges} height={360} />
                          </div>
                        </div>

                        <div className="mt-4 border-t border-[color:var(--border)] pt-3">
                          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">
                            Supporting complaints ({issue.supporting_complaints.length})
                          </p>
                          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                            {issue.supporting_complaints.map((complaint) => (
                              <Link
                                key={complaint.id}
                                to={`/app/complaints/${complaint.id}`}
                                className="flex items-center gap-2 rounded-md border border-[color:var(--border)] px-2.5 py-1.5 transition hover:border-brand-500/40"
                              >
                                <span className="mono shrink-0 text-[0.64rem] text-brand-600 dark:text-brand-400">{complaint.reference}</span>
                                <span className="min-w-0 flex-1 truncate text-[0.72rem]">{complaint.title}</span>
                                <StatusChip status={complaint.status} className="h-[1.15rem] px-1.5 text-[0.56rem]" />
                              </Link>
                            ))}
                          </div>
                        </div>

                        <div className="mt-3 flex items-start gap-2 rounded-md border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/60 px-3 py-2">
                          <AlertTriangle className="mt-0.5 size-3 shrink-0 text-amber-500" />
                          <p className="text-[0.66rem] leading-relaxed text-muted">
                            These are statistical patterns and proposed hypotheses, not confirmed causes. Field
                            verification by the responsible department is required before action.
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[color:var(--border)] pt-2.5 text-[0.66rem] text-faint">
                    <span>Owner: {issue.department}</span>
                    <span>Investigation: {issue.hypotheses[0]?.investigation.slice(0, 60) ?? '—'}…</span>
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
