import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  BrainCircuit,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  FileText,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Pencil,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { api, type ComplaintDetail, type MetaOptions } from '@/lib/api'
import { useApi } from '@/lib/hooks'
import { useToast, useApiErrorToast } from '@/context/ToastContext'
import { useAuth } from '@/context/AuthContext'
import { PageHeader } from '@/components/layout/Shell'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeading } from '@/components/ui/Card'
import { PriorityChip, StatusChip, SyntheticBadge } from '@/components/ui/Chips'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { ErrorState, Skeleton } from '@/components/ui/Skeleton'
import { ComplaintForm } from '@/components/ComplaintForm'
import { SimilarityBars } from '@/components/charts/Charts'
import { formatDateTime, formatNumber, relativeTime } from '@/lib/utils'

const STATUS_FLOW = ['Open', 'Under Review', 'In Progress', 'Resolved', 'Reopened']

export default function ComplaintDetailPage() {
  const { id } = useParams()
  const complaintId = Number(id)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const showError = useApiErrorToast()
  const { isAdmin, user } = useAuth()

  const detail = useApi<ComplaintDetail>(() => api.complaint(complaintId), [complaintId])
  const meta = useApi<MetaOptions>(() => api.meta(), [])

  const [editOpen, setEditOpen] = useState(params.get('edit') === '1')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [statusBusy, setStatusBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [analysis, setAnalysis] = useState<ComplaintDetail['latest_analysis']>(null)
  const [analyzing, setAnalyzing] = useState(false)

  useEffect(() => {
    if (detail.data?.latest_analysis) setAnalysis(detail.data.latest_analysis)
  }, [detail.data?.latest_analysis])

  if (detail.loading && !detail.data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    )
  }

  if (detail.error || !detail.data) {
    return <ErrorState message={detail.error?.message ?? 'Complaint not found'} onRetry={detail.refetch} />
  }

  const complaint = detail.data
  const canDelete = isAdmin || (complaint.status !== 'Resolved' && complaint.id > 0)

  async function changeStatus(nextStatus: string) {
    if (nextStatus === complaint.status) return
    setStatusBusy(true)
    try {
      const updated = await api.updateComplaint(complaint.id, { status: nextStatus })
      detail.setData(updated)
      toast.success('Status updated', `${complaint.reference} → ${nextStatus}`)
    } catch (err) {
      showError(err, 'Could not change status')
    } finally {
      setStatusBusy(false)
    }
  }

  async function submitNote(event: React.FormEvent) {
    event.preventDefault()
    if (noteText.trim().length < 3) return
    setSavingNote(true)
    try {
      const updated = await api.addNote(complaint.id, noteText.trim())
      detail.setData(updated)
      setNoteText('')
      toast.success('Note added', 'The officer note is recorded in the complaint history.')
    } catch (err) {
      showError(err, 'Could not add the note')
    } finally {
      setSavingNote(false)
    }
  }

  async function runAnalysis() {
    setAnalyzing(true)
    try {
      const result = await api.analyze({
        text: complaint.description,
        title: complaint.title,
        district: complaint.district,
        complaint_id: complaint.id,
      })
      setAnalysis({ ...result, similar: (result as any).similar_complaints ?? [] })
      detail.refetch()
      toast.success('Analysis complete', `Classified as ${result.predicted_category}`)
    } catch (err) {
      showError(err, 'Analysis failed')
    } finally {
      setAnalyzing(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      const response = await api.deleteComplaint(complaint.id)
      toast.success('Complaint deleted', response.message)
      navigate('/app/complaints')
    } catch (err) {
      showError(err, 'Could not delete the complaint')
      setDeleting(false)
    }
  }

  const similar = analysis?.similar ?? analysis?.similar_complaints ?? []

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link to="/app/complaints" className="btn btn-subtle btn-sm">
          <ArrowLeft className="size-3.5" /> Back to register
        </Link>
      </div>

      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <span className="mono">{complaint.reference}</span> · {complaint.category}
          </span> as unknown as string
        }
        title={complaint.title}
        description={complaint.department}
        icon={<ClipboardList className="size-[1.1rem]" />}
        actions={
          <>
            <Button variant="ghost" size="sm" icon={<Pencil className="size-3.5" />} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<BrainCircuit className="size-3.5" />}
              loading={analyzing}
              onClick={runAnalysis}
            >
              Re-run AI
            </Button>
            <Button variant="danger" size="sm" icon={<Trash2 className="size-3.5" />} onClick={() => setDeleteOpen(true)} disabled={!canDelete}>
              Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        {/* ------------------------------------------------ left column */}
        <div className="space-y-4">
          <Card padding="lg">
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip status={complaint.status} />
              <PriorityChip priority={complaint.priority} />
              {complaint.is_synthetic && <SyntheticBadge />}
              {complaint.reopen_count > 0 && (
                <span className="chip border border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300">
                  <RotateCcw className="size-2.5" /> Reopened {complaint.reopen_count}×
                </span>
              )}
            </div>

            <p className="mt-4 text-[0.86rem] leading-relaxed text-[color:var(--text)]">{complaint.description}</p>

            <div className="mt-5 grid gap-3 border-t border-[color:var(--border)] pt-4 sm:grid-cols-2">
              {[
                { icon: Building2, label: 'District', value: complaint.district },
                { icon: MapPin, label: 'Locality', value: complaint.locality ?? 'Not specified' },
                { icon: CalendarDays, label: 'Complained at', value: formatDateTime(complaint.complained_at) },
                {
                  icon: Clock,
                  label: 'Resolved at',
                  value: complaint.resolved_at ? formatDateTime(complaint.resolved_at) : 'Not resolved',
                },
              ].map((item) => (
                <div key={item.label} className="flex items-start gap-2.5">
                  <item.icon className="mt-0.5 size-3.5 shrink-0 text-faint" />
                  <div className="min-w-0">
                    <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">{item.label}</p>
                    <p className="truncate text-[0.8rem]">{item.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* status workflow */}
          <Card padding="lg">
            <SectionHeading title="Complaint status" eyebrow="Workflow" description="Status changes are validated and recorded in the history below." />
            <div className="mt-4 flex flex-wrap gap-1.5">
              {STATUS_FLOW.map((status) => {
                const active = complaint.status === status
                return (
                  <button
                    key={status}
                    onClick={() => changeStatus(status)}
                    disabled={statusBusy || active}
                    className={`chip h-8 border px-3 transition ${
                      active
                        ? 'border-brand-500/50 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                        : 'border-[color:var(--border-strong)] text-muted hover:border-brand-500/40 hover:text-[color:var(--text)]'
                    } disabled:opacity-100`}
                  >
                    {statusBusy && !active ? <Loader2 className="size-2.5 animate-spin" /> : active ? <CheckCircle2 className="size-2.5" /> : null}
                    {status}
                  </button>
                )
              })}
            </div>
          </Card>

          {/* AI analysis */}
          <Card padding="lg">
            <SectionHeading
              title="AI analysis"
              eyebrow={analysis?.engine ?? 'not run yet'}
              description="Category, department, priority and summary produced by the local model."
              action={
                <Button size="sm" variant="ghost" icon={<Sparkles className="size-3.5" />} onClick={runAnalysis} loading={analyzing}>
                  Analyse
                </Button>
              }
            />
            {analysis ? (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-4">
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    { label: 'Category', value: analysis.predicted_category, sub: `${(analysis.category_confidence * 100).toFixed(1)}% confidence` },
                    { label: 'Suggested priority', value: analysis.suggested_priority, sub: `score ${analysis.priority_score}` },
                    { label: 'Department', value: analysis.suggested_department.split('(')[0].trim(), sub: 'suggested owner' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/60 p-3">
                      <p className="text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-faint">{item.label}</p>
                      <p className="mt-1 text-[0.82rem] font-semibold leading-tight">{item.value}</p>
                      <p className="mt-0.5 text-[0.66rem] text-muted">{item.sub}</p>
                    </div>
                  ))}
                </div>

                <div>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">Summary</p>
                  <p className="mt-1 text-[0.8rem] leading-relaxed text-muted">{analysis.summary}</p>
                </div>

                <div>
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">Keywords</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {analysis.keywords.map((keyword) => (
                      <span key={keyword} className="chip border border-brand-500/20 bg-brand-500/8 text-brand-600 dark:text-brand-300">
                        {keyword}
                      </span>
                    ))}
                  </div>
                </div>

                {analysis.priority_reasons && analysis.priority_reasons.length > 0 && (
                  <div>
                    <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">Priority reasoning</p>
                    <ul className="mt-1.5 space-y-1">
                      {analysis.priority_reasons.map((reason) => (
                        <li key={reason} className="flex gap-2 text-[0.76rem] text-muted">
                          <span className="mt-1.5 size-1 shrink-0 rounded-full bg-brand-500" />
                          {reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {similar.length > 0 && (
                  <div>
                    <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">
                      Similar complaints in {complaint.district}
                    </p>
                    <div className="mt-1.5 space-y-1.5">
                      {similar.slice(0, 4).map((item) => (
                        <Link
                          key={`${item.reference}-${item.similarity}`}
                          to={item.id ? `/app/complaints/${item.id}` : '#'}
                          className="flex items-center gap-2 rounded-lg border border-[color:var(--border)] px-2.5 py-2 transition hover:border-brand-500/40"
                        >
                          <Copy className="size-3 shrink-0 text-cyan-500" />
                          <span className="mono shrink-0 text-[0.68rem] text-brand-600 dark:text-brand-400">{item.reference}</span>
                          <span className="min-w-0 flex-1 truncate text-[0.72rem] text-muted">{item.title}</span>
                          <span className="mono shrink-0 text-[0.68rem] font-semibold text-cyan-500">
                            {(item.similarity * 100).toFixed(0)}%
                          </span>
                        </Link>
                      ))}
                    </div>
                    <div className="mt-2">
                      <SimilarityBars value={similar[0]?.similarity ?? 0} threshold={0.42} duplicateThreshold={0.62} />
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="mt-4 flex flex-col items-center gap-2 rounded-lg border border-dashed border-[color:var(--border-strong)] py-8 text-center">
                <BrainCircuit className="size-5 text-faint" />
                <p className="text-xs text-muted">No analysis stored for this complaint yet.</p>
                <Button size="sm" variant="ghost" onClick={runAnalysis} loading={analyzing}>
                  Run the AI engine
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* ----------------------------------------------- right column */}
        <div className="space-y-4">
          <Card padding="lg">
            <SectionHeading title="Officer notes" eyebrow="Case log" />
            <form onSubmit={submitNote} className="mt-3">
              <textarea
                className="input min-h-[4.5rem] text-[0.8rem]"
                placeholder="Add a field note, inspection result or hand-off detail…"
                value={noteText}
                onChange={(event) => setNoteText(event.target.value)}
                maxLength={2000}
              />
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[0.66rem] text-faint">{noteText.length}/2000</span>
                <Button type="submit" size="sm" loading={savingNote} icon={<MessageSquarePlus className="size-3.5" />} disabled={noteText.trim().length < 3}>
                  Add note
                </Button>
              </div>
            </form>
          </Card>

          <Card padding="lg">
            <SectionHeading title="Complaint history" eyebrow={`${complaint.history.length} entries`} />
            <div className="mt-4 max-h-[26rem] space-y-3 overflow-y-auto pr-1">
              {complaint.history.length === 0 && (
                <p className="text-xs text-muted">No history entries recorded.</p>
              )}
              {[...complaint.history].reverse().map((entry) => (
                <div key={entry.id} className="relative border-l border-[color:var(--border-strong)] pl-3.5">
                  <span className="absolute -left-[3.5px] top-1.5 size-1.5 rounded-full bg-brand-500" />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="chip border border-[color:var(--border-strong)] text-[0.6rem] capitalize text-muted">
                      {entry.action.replace(/_/g, ' ')}
                    </span>
                    {entry.to_status && entry.from_status !== entry.to_status && (
                      <span className="text-[0.66rem] text-faint">
                        {entry.from_status ?? '—'} → {entry.to_status}
                      </span>
                    )}
                  </div>
                  {entry.note && <p className="mt-1 text-[0.74rem] leading-relaxed text-muted">{entry.note}</p>}
                  <p className="mt-1 text-[0.62rem] text-faint">
                    {entry.actor_name ?? 'System'} · {formatDateTime(entry.created_at)} · {relativeTime(entry.created_at)}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Modal open={editOpen} onClose={() => { setEditOpen(false); const next = new URLSearchParams(params); next.delete('edit'); setParams(next, { replace: true }) }} title={`Edit ${complaint.reference}`} size="lg">
        <ComplaintForm
          meta={meta.data}
          initial={complaint}
          onCancel={() => setEditOpen(false)}
          onSaved={(updated) => {
            setEditOpen(false)
            detail.refetch()
            toast.success('Complaint updated', `${updated.reference} saved`)
          }}
          submitLabel="Save changes"
        />
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title={`Delete ${complaint.reference}?`}
        description="This permanently removes the complaint with its history and analyses, and writes an entry to the audit log."
      />
    </div>
  )
}
