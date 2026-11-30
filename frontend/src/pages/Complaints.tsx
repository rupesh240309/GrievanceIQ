import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ClipboardList,
  Download,
  Filter,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { api, type Complaint, type ComplaintPage, type MetaOptions } from '@/lib/api'
import { useApi, useDebounced } from '@/lib/hooks'
import { useToast, useApiErrorToast } from '@/context/ToastContext'
import { useAuth } from '@/context/AuthContext'
import { PageHeader } from '@/components/layout/Shell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PriorityChip, StatusChip, SyntheticBadge } from '@/components/ui/Chips'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, TableSkeleton } from '@/components/ui/Skeleton'
import { ComplaintForm } from '@/components/ComplaintForm'
import { formatDate, formatNumber, relativeTime } from '@/lib/utils'

const PAGE_SIZE = 10

export default function Complaints() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const showError = useApiErrorToast()
  const { isAdmin } = useAuth()

  const [searchInput, setSearchInput] = useState(params.get('search') ?? '')
  const search = useDebounced(searchInput, 380)
  const [page, setPage] = useState(1)
  const [showFilters, setShowFilters] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Complaint | null>(null)
  const [deleting, setDeleting] = useState(false)

  const district = params.get('district') ?? ''
  const category = params.get('category') ?? ''
  const status = params.get('status') ?? ''
  const priority = params.get('priority') ?? ''
  const department = params.get('department') ?? ''
  const sort = params.get('sort') ?? 'recent'

  const meta = useApi<MetaOptions>(() => api.meta(), [])

  useEffect(() => {
    setPage(1)
  }, [search, district, category, status, priority, department, sort])

  const query = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      search: search || undefined,
      district: district || undefined,
      category: category || undefined,
      status: status || undefined,
      priority: priority || undefined,
      department: department || undefined,
      sort,
    }),
    [page, search, district, category, status, priority, department, sort],
  )

  const list = useApi<ComplaintPage>(() => api.complaints(query), [JSON.stringify(query)])

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const activeFilters = [
    district && { key: 'district', label: district },
    category && { key: 'category', label: category },
    status && { key: 'status', label: status },
    priority && { key: 'priority', label: `${priority} priority` },
    department && { key: 'department', label: department },
  ].filter(Boolean) as Array<{ key: string; label: string }>

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const response = await api.deleteComplaint(deleteTarget.id)
      toast.success('Complaint deleted', response.message)
      setDeleteTarget(null)
      list.refetch()
    } catch (err) {
      showError(err, 'Could not delete the complaint')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Complaint register"
        title="Every grievance, in one operational view"
        description="Search, filter, assign and progress complaints. All writes are validated server-side and recorded in the immutable complaint history."
        icon={<ClipboardList className="size-[1.1rem]" />}
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<Download className="size-3.5" />}
              onClick={() => {
                const url = api.exportUrl({
                  district: district || undefined,
                  category: category || undefined,
                  status: status || undefined,
                })
                window.open(url, '_blank')
              }}
            >
              Export CSV
            </Button>
            <Button size="sm" icon={<Plus className="size-3.5" />} onClick={() => setCreateOpen(true)}>
              New complaint
            </Button>
          </>
        }
      />

      {/* search + filter toolbar */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[12rem] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input
              className="input pl-9"
              placeholder="Search title, description, reference or locality…"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Search complaints"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-faint hover:text-[color:var(--text)]"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <select className="input w-auto" value={sort} onChange={(e) => setFilter('sort', e.target.value)} aria-label="Sort">
            <option value="recent">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="priority">Priority</option>
            <option value="reopened">Most reopened</option>
          </select>
          <Button
            variant="ghost"
            size="sm"
            icon={<Filter className="size-3.5" />}
            onClick={() => setShowFilters((prev) => !prev)}
          >
            Filters
            {activeFilters.length > 0 && (
              <span className="ml-1 rounded-full bg-brand-500 px-1.5 text-[0.62rem] text-white">{activeFilters.length}</span>
            )}
            <ChevronDown className={`size-3 transition ${showFilters ? 'rotate-180' : ''}`} />
          </Button>
        </div>

        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="grid gap-2.5 overflow-hidden border-t border-[color:var(--border)] pt-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div>
              <label className="label">District</label>
              <select className="input" value={district} onChange={(e) => setFilter('district', e.target.value)}>
                <option value="">All districts</option>
                {(meta.data?.districts ?? []).map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Category</label>
              <select className="input" value={category} onChange={(e) => setFilter('category', e.target.value)}>
                <option value="">All categories</option>
                {(meta.data?.categories ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={status} onChange={(e) => setFilter('status', e.target.value)}>
                <option value="">All statuses</option>
                {(meta.data?.statuses ?? []).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input" value={priority} onChange={(e) => setFilter('priority', e.target.value)}>
                <option value="">All priorities</option>
                {(meta.data?.priorities ?? []).map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Department</label>
              <select className="input" value={department} onChange={(e) => setFilter('department', e.target.value)}>
                <option value="">All departments</option>
                {(meta.data?.departments ?? []).map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </motion.div>
        )}

        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                onClick={() => setFilter(filter.key, '')}
                className="chip border border-brand-500/25 bg-brand-500/10 text-brand-600 transition hover:bg-brand-500/20 dark:text-brand-300"
              >
                {filter.label} <X className="size-2.5" />
              </button>
            ))}
            <button
              onClick={() => setParams({}, { replace: true })}
              className="text-[0.7rem] font-medium text-muted underline-offset-2 hover:underline"
            >
              Clear all
            </button>
          </div>
        )}
      </Card>

      {/* result meta */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-[0.75rem] text-muted">
          {list.loading ? 'Loading…' : `${formatNumber(list.data?.total ?? 0)} complaint${(list.data?.total ?? 0) === 1 ? '' : 's'}`}
          {list.data && list.data.pages > 1 && ` · page ${list.data.page} of ${list.data.pages}`}
        </p>
        <p className="text-[0.7rem] text-faint">All records are synthetic demonstration data</p>
      </div>

      {/* table */}
      {list.loading && !list.data ? (
        <TableSkeleton rows={8} />
      ) : list.error ? (
        <ErrorState message={list.error.message} onRetry={list.refetch} />
      ) : list.data && list.data.items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-5" />}
          title="No complaints match those filters"
          description="Adjust the search or clear the filters. New complaints can be registered with the button above."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)} icon={<Plus className="size-3.5" />}>
              Register a complaint
            </Button>
          }
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-left text-[0.8rem]">
              <thead>
                <tr className="border-b border-[color:var(--border)] text-[0.66rem] uppercase tracking-[0.09em] text-faint">
                  <th className="px-4 py-2.5 font-semibold">Reference</th>
                  <th className="px-4 py-2.5 font-semibold">Complaint</th>
                  <th className="px-4 py-2.5 font-semibold">Location</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Priority</th>
                  <th className="px-4 py-2.5 font-semibold">Age</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.items.map((complaint, index) => (
                  <motion.tr
                    key={complaint.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: Math.min(index * 0.02, 0.2) }}
                    className="group border-b border-[color:var(--border)] last:border-0 hover:bg-[color:var(--surface-sunken)]/60"
                  >
                    <td className="px-4 py-2.5 align-top">
                      <Link to={`/app/complaints/${complaint.id}`} className="mono font-medium text-brand-600 hover:underline dark:text-brand-400">
                        {complaint.reference}
                      </Link>
                      {complaint.reopen_count > 0 && (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 text-[0.62rem] text-rose-500">
                          <RotateCcw className="size-2.5" />
                          {complaint.reopen_count}×
                        </span>
                      )}
                    </td>
                    <td className="max-w-[22rem] px-4 py-2.5 align-top">
                      <Link to={`/app/complaints/${complaint.id}`} className="block truncate font-medium hover:text-brand-500">
                        {complaint.title}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[0.66rem] text-muted">
                        <span className="truncate">{complaint.category}</span>
                        {complaint.is_synthetic && <SyntheticBadge className="h-[1.1rem] px-1 text-[0.58rem]" />}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-top">
                      <p className="text-[0.75rem]">{complaint.district}</p>
                      <p className="truncate text-[0.66rem] text-muted">{complaint.locality ?? '—'}</p>
                    </td>
                    <td className="px-4 py-2.5 align-top">
                      <StatusChip status={complaint.status} />
                    </td>
                    <td className="px-4 py-2.5 align-top">
                      <PriorityChip priority={complaint.priority} />
                    </td>
                    <td className="px-4 py-2.5 align-top whitespace-nowrap">
                      <p className="text-[0.72rem]">{formatDate(complaint.complained_at)}</p>
                      <p className="text-[0.64rem] text-faint">{relativeTime(complaint.complained_at)}</p>
                    </td>
                    <td className="px-4 py-2.5 align-top">
                      <div className="flex items-center justify-end gap-1 opacity-60 transition group-hover:opacity-100">
                        <button
                          onClick={() => navigate(`/app/complaints/${complaint.id}`)}
                          className="rounded-md p-1.5 text-muted transition hover:bg-brand-500/10 hover:text-brand-500"
                          title="Open"
                          aria-label={`Open ${complaint.reference}`}
                        >
                          <ArrowRight className="size-3.5" />
                        </button>
                        <button
                          onClick={() => navigate(`/app/complaints/${complaint.id}?edit=1`)}
                          className="rounded-md p-1.5 text-muted transition hover:bg-violet-500/10 hover:text-violet-500"
                          title="Edit"
                          aria-label={`Edit ${complaint.reference}`}
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(complaint)}
                          className="rounded-md p-1.5 text-muted transition hover:bg-rose-500/10 hover:text-rose-500"
                          title="Delete"
                          aria-label={`Delete ${complaint.reference}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

          {list.data && list.data.pages > 1 && (
            <div className="flex items-center justify-between border-t border-[color:var(--border)] px-4 py-2.5">
              <p className="text-[0.7rem] text-muted">
                Showing {(list.data.page - 1) * list.data.page_size + 1}–
                {Math.min(list.data.page * list.data.page_size, list.data.total)} of {list.data.total}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={list.data.page <= 1}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                >
                  <ArrowLeft className="size-3" /> Prev
                </button>
                <span className="mono px-1 text-[0.7rem] text-muted">
                  {list.data.page}/{list.data.pages}
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={list.data.page >= list.data.pages}
                  onClick={() => setPage((value) => Math.min(list.data!.pages, value + 1))}
                >
                  Next <ArrowRight className="size-3" />
                </button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* create modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register a new complaint"
        description="Classification, department and priority suggestions are produced by the AI engine after creation."
        size="lg"
      >
        <ComplaintForm
          meta={meta.data}
          onCancel={() => setCreateOpen(false)}
          onSaved={(complaint) => {
            setCreateOpen(false)
            toast.success('Complaint registered', `${complaint.reference} · ${complaint.district}`)
            list.refetch()
            navigate(`/app/complaints/${complaint.id}`)
          }}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title={`Delete ${deleteTarget?.reference ?? 'complaint'}?`}
        description={
          isAdmin
            ? 'This permanently removes the complaint together with its history, analyses and linked recommendations. The deletion is written to the audit log.'
            : 'Officers may only delete complaints they registered and that are not yet resolved. This action is written to the audit log.'
        }
      />
    </div>
  )
}
