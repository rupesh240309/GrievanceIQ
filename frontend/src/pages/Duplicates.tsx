import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeftRight,
  Check,
  Copy,
  GitMerge,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react'
import { api, type SimilarityResponse } from '@/lib/api'
import { useApi } from '@/lib/hooks'
import { useApiErrorToast, useToast } from '@/context/ToastContext'
import { PageHeader } from '@/components/layout/Shell'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeading } from '@/components/ui/Card'
import { SimilarityBars } from '@/components/charts/Charts'
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/Skeleton'
import { Modal } from '@/components/ui/Modal'
import { cn, formatPercent } from '@/lib/utils'

const DISTRICTS = ['', 'Bhopal', 'Indore', 'Jabalpur', 'Chhindwara', 'Seoni']

export default function Duplicates() {
  const toast = useToast()
  const showError = useApiErrorToast()
  const [district, setDistrict] = useState('')
  const [limit, setLimit] = useState(14)
  const [compareId, setCompareId] = useState<number | null>(null)
  const [textA, setTextA] = useState('')
  const [textB, setTextB] = useState('')
  const [comparing, setComparing] = useState(false)
  const [compareResult, setCompareResult] = useState<number | null>(null)
  const [reviewing, setReviewing] = useState<string | null>(null)

  const data = useApi<SimilarityResponse>(
    () => api.similarity({ district: district || undefined, limit }),
    [district, limit],
  )

  const pairs = data.data?.pairs ?? []
  const clusters = data.data?.clusters ?? []
  const threshold = data.data?.threshold ?? 0.42
  const duplicateThreshold = data.data?.duplicate_threshold ?? 0.62

  const decided = useMemo(() => pairs.filter((pair) => pair.review_decision).length, [pairs])

  async function review(pair: NonNullable<SimilarityResponse['pairs']>[number], decision: 'duplicate' | 'distinct') {
    setReviewing(`${pair.complaint_a_id}-${pair.complaint_b_id}`)
    try {
      await api.reviewPair({
        complaint_a_id: pair.complaint_a_id,
        complaint_b_id: pair.complaint_b_id,
        similarity: pair.similarity,
        decision,
      })
      toast.success(
        decision === 'duplicate' ? 'Marked as duplicate pair' : 'Marked as distinct issues',
        'The human review decision is stored with your account.',
      )
      data.refetch()
    } catch (err) {
      showError(err, 'Could not record the review')
    } finally {
      setReviewing(null)
    }
  }

  async function compare(event: React.FormEvent) {
    event.preventDefault()
    if (!textA.trim() || !textB.trim()) return
    setComparing(true)
    setCompareResult(null)
    try {
      const response = await api.compareText({
        text_a: textA.trim(),
        text_b: textB.trim(),
        district: district || undefined,
      })
      const direct = response.pairs[0]?.similarity ?? 0
      setCompareResult(direct)
    } catch (err) {
      showError(err, 'Comparison failed')
    } finally {
      setComparing(false)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Repeat complaint detection"
        title="Which complaints are the same problem?"
        description="Every complaint is vectorised with TF-IDF and compared by cosine similarity. Pairs above the threshold are grouped into recurring patterns — and nothing is merged until an officer decides."
        icon={<Copy className="size-[1.1rem]" />}
        actions={
          <>
            <select className="input h-9 w-auto text-[0.78rem]" value={district} onChange={(e) => setDistrict(e.target.value)} aria-label="Filter district">
              {DISTRICTS.map((name) => (
                <option key={name || 'all'} value={name}>{name || 'All districts'}</option>
              ))}
            </select>
            <Button variant="ghost" size="sm" icon={<RefreshCw className={cn('size-3.5', data.loading && 'animate-spin')} />} onClick={data.refetch}>
              Recompute
            </Button>
          </>
        }
      />

      {/* summary strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Similar pairs found', value: pairs.length, tone: '#22d3ee' },
          { label: 'Recurring clusters', value: clusters.length, tone: '#8b5cf6' },
          { label: 'Human decisions', value: decided, tone: '#34d399' },
          { label: 'Similarity threshold', value: `${(threshold * 100).toFixed(0)}%`, tone: '#fbbf24' },
        ].map((item, index) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="card p-4"
          >
            <p className="text-[0.66rem] font-semibold uppercase tracking-[0.09em] text-faint">{item.label}</p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight" style={{ color: item.tone }}>
              {item.value}
            </p>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        {/* pairs list */}
        <Card padding="lg">
          <SectionHeading
            title="Similar complaint pairs"
            eyebrow="Cosine similarity ranked"
            description={`Pairs at or above ${(threshold * 100).toFixed(0)}%. Pairs above ${(duplicateThreshold * 100).toFixed(0)}% are strong duplicate candidates.`}
            action={
              <select className="input h-8 w-auto text-[0.72rem]" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                {[8, 14, 25, 40].map((value) => <option key={value} value={value}>Top {value}</option>)}
              </select>
            }
          />
          <div className="mt-4">
            {data.loading && !data.data ? (
              <ListSkeleton rows={5} />
            ) : data.error ? (
              <ErrorState message={data.error.message} onRetry={data.refetch} />
            ) : pairs.length === 0 ? (
              <EmptyState
                icon={<Check className="size-5" />}
                title="No similar pairs above the threshold"
                description="The corpus has no near-duplicate text for this selection. Lower the threshold in the backend configuration to widen the net."
              />
            ) : (
              <div className="space-y-2.5">
                {pairs.map((pair, index) => {
                  const key = `${pair.complaint_a_id}-${pair.complaint_b_id}`
                  const strong = pair.similarity >= duplicateThreshold
                  return (
                    <motion.div
                      key={key}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(index * 0.03, 0.25) }}
                      className={cn(
                        'rounded-lg border p-3 transition',
                        pair.review_decision === 'duplicate'
                          ? 'border-emerald-500/35 bg-emerald-500/5'
                          : pair.review_decision === 'distinct'
                            ? 'border-slate-500/25 bg-slate-500/5'
                            : strong
                              ? 'border-rose-500/25 bg-rose-500/[0.04]'
                              : 'border-[color:var(--border)]',
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mono text-[0.7rem] font-semibold text-cyan-500">{(pair.similarity * 100).toFixed(1)}%</span>
                        <span className="chip border border-[color:var(--border-strong)] text-[0.62rem] text-muted">{pair.district}</span>
                        <span className="chip border border-[color:var(--border-strong)] text-[0.62rem] text-muted">{pair.category}</span>
                        {pair.review_decision && (
                          <span
                            className={cn(
                              'chip border text-[0.62rem]',
                              pair.review_decision === 'duplicate'
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                                : 'border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-300',
                            )}
                          >
                            {pair.review_decision === 'duplicate' ? <GitMerge className="size-2.5" /> : <X className="size-2.5" />}
                            {pair.review_decision}
                          </span>
                        )}
                        {strong && !pair.review_decision && (
                          <span className="chip border border-rose-500/25 bg-rose-500/10 text-[0.62rem] text-rose-600 dark:text-rose-300">
                            strong candidate
                          </span>
                        )}
                      </div>

                      <div className="mt-2 grid gap-1.5 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                        <Link to={`/app/complaints/${pair.complaint_a_id}`} className="min-w-0 rounded-md bg-[color:var(--surface-sunken)]/60 px-2 py-1.5 transition hover:bg-[color:var(--surface-sunken)]">
                          <p className="mono text-[0.62rem] text-brand-600 dark:text-brand-400">{pair.complaint_a_reference}</p>
                          <p className="truncate text-[0.74rem]">{pair.complaint_a_title}</p>
                          <p className="mt-0.5 text-[0.62rem] text-faint">{pair.status_a}</p>
                        </Link>
                        <ArrowLeftRight className="mx-auto hidden size-3.5 text-faint sm:block" />
                        <Link to={`/app/complaints/${pair.complaint_b_id}`} className="min-w-0 rounded-md bg-[color:var(--surface-sunken)]/60 px-2 py-1.5 transition hover:bg-[color:var(--surface-sunken)]">
                          <p className="mono text-[0.62rem] text-brand-600 dark:text-brand-400">{pair.complaint_b_reference}</p>
                          <p className="truncate text-[0.74rem]">{pair.complaint_b_title}</p>
                          <p className="mt-0.5 text-[0.62rem] text-faint">{pair.status_b}</p>
                        </Link>
                      </div>

                      <div className="mt-2"><SimilarityBars value={pair.similarity} threshold={threshold} duplicateThreshold={duplicateThreshold} /></div>

                      <div className="mt-2 flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => review(pair, 'distinct')}
                          disabled={reviewing === key}
                          className="btn btn-subtle btn-sm"
                        >
                          {reviewing === key ? <Loader2 className="size-3 animate-spin" /> : <X className="size-3" />} Distinct
                        </button>
                        <button
                          onClick={() => review(pair, 'duplicate')}
                          disabled={reviewing === key}
                          className="btn btn-ghost btn-sm"
                        >
                          <Check className="size-3" /> Duplicate
                        </button>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </div>
        </Card>

        {/* right rail */}
        <div className="space-y-4">
          <Card padding="lg">
            <SectionHeading title="Recurring clusters" eyebrow="Union-find grouping" description="Connected components of the threshold graph." />
            <div className="mt-3 space-y-2">
              {data.loading && !data.data ? (
                <ListSkeleton rows={3} />
              ) : clusters.length === 0 ? (
                <p className="text-xs text-muted">No cluster with two or more members.</p>
              ) : (
                clusters.map((cluster) => (
                  <div key={cluster.cluster_id} className="rounded-lg border border-[color:var(--border)] p-2.5">
                    <div className="flex items-center gap-2">
                      <span className="mono chip border border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-300">
                        {cluster.cluster_id}
                      </span>
                      <span className="text-[0.76rem] font-semibold">{cluster.category}</span>
                      <span className="ml-auto text-[0.68rem] text-muted">{cluster.size} members</span>
                    </div>
                    <p className="mt-1 text-[0.66rem] text-muted">
                      {cluster.district} · max {formatPercent(cluster.max_similarity * 100)} · mean{' '}
                      {formatPercent(cluster.mean_similarity * 100)}
                      {cluster.reopened > 0 && <span className="text-rose-500"> · {cluster.reopened} reopened</span>}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {cluster.keywords.slice(0, 5).map((keyword) => (
                        <span key={keyword} className="chip border border-[color:var(--border)] text-[0.58rem] text-muted">{keyword}</span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card padding="lg">
            <SectionHeading title="Compare two texts" eyebrow="Direct similarity" description="Run cosine similarity on any two passages." />
            <form onSubmit={compare} className="mt-3 space-y-2">
              <textarea
                className="input min-h-[4rem] text-[0.76rem]"
                placeholder="First complaint text…"
                value={textA}
                onChange={(e) => setTextA(e.target.value)}
                maxLength={6000}
              />
              <textarea
                className="input min-h-[4rem] text-[0.76rem]"
                placeholder="Second complaint text…"
                value={textB}
                onChange={(e) => setTextB(e.target.value)}
                maxLength={6000}
              />
              <Button type="submit" size="sm" className="w-full" loading={comparing} icon={<Sliders className="size-3.5" />}>
                Compare
              </Button>
            </form>
            {compareResult !== null && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 rounded-lg border border-[color:var(--border)] p-3">
                <p className="mono text-lg font-semibold text-cyan-500">{formatPercent(compareResult * 100)}</p>
                <p className="text-[0.68rem] text-muted">
                  {compareResult >= duplicateThreshold
                    ? 'Strong duplicate candidate — review manually.'
                    : compareResult >= threshold
                      ? 'Above the similar threshold — related but not identical.'
                      : 'Below the similar threshold — likely a distinct issue.'}
                </p>
                <div className="mt-2"><SimilarityBars value={compareResult} threshold={threshold} duplicateThreshold={duplicateThreshold} /></div>
              </motion.div>
            )}
          </Card>

          <Card padding="lg" className="border-emerald-500/25">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <div>
                <p className="text-[0.78rem] font-semibold">Human review is mandatory</p>
                <p className="mt-1 text-[0.72rem] leading-relaxed text-muted">
                  Similarity is evidence, not proof. The system never merges, closes or deletes a record based on a
                  score. Every duplicate decision is attributed to the officer who made it.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <Modal open={compareId !== null} onClose={() => setCompareId(null)} title="Pair detail" size="md">
        <p className="text-sm text-muted">Complaint #{compareId}</p>
      </Modal>
    </div>
  )
}
