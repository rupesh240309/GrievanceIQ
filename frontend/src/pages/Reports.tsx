import { useState } from 'react'
import { motion } from 'motion/react'
import {
  Activity,
  BarChart3,
  Download,
  FileJson,
  FileSpreadsheet,
  Loader2,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { api, type AuditEntry, type Overview } from '@/lib/api'
import { useApi } from '@/lib/hooks'
import { useAuth } from '@/context/AuthContext'
import { useApiErrorToast, useToast } from '@/context/ToastContext'
import { PageHeader } from '@/components/layout/Shell'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeading } from '@/components/ui/Card'
import { EmptyState, ListSkeleton } from '@/components/ui/Skeleton'
import { CategoryRadarChart, DistributionBarChart, DonutChart } from '@/components/charts/Charts'
import { categoryColor, formatDateTime, formatNumber, relativeTime } from '@/lib/utils'

export default function Reports() {
  const { isAdmin, user } = useAuth()
  const toast = useToast()
  const showError = useApiErrorToast()
  const [downloading, setDownloading] = useState<string | null>(null)

  const audit = useApi<AuditEntry[]>(() => api.audit(60), [])
  const users = useApi<Array<Record<string, any>>>(() => (isAdmin ? api.users() : Promise.resolve([])), [isAdmin])
  const overview = useApi<Overview>(() => api.overview(), [])
  const categories = useApi(() => api.categories(), [])
  const districts = useApi(() => api.districts(), [])
  const statusMix = useApi(() => api.statusBreakdown(), [])

  async function download(kind: 'csv' | 'json') {
    setDownloading(kind)
    try {
      const response = await fetch(api.exportUrl({ fmt: kind }), {
        headers: { Authorization: `Bearer ${localStorage.getItem('giq-token') ?? ''}` },
      })
      if (!response.ok) throw new Error(`Export failed (${response.status})`)
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `grievanceiq-report.${kind}`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      toast.success('Export downloaded', `Your ${kind.toUpperCase()} report is ready.`)
    } catch (err) {
      showError(err, 'Could not export the report')
    } finally {
      setDownloading(null)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Reports & audit"
        title="Exportable evidence, attributable actions"
        description="Generate data exports for review meetings and inspect the audit trail of every write performed in this console. Audit visibility is restricted to administrators."
        icon={<BarChart3 className="size-[1.1rem]" />}
        actions={
          <>
            <Button variant="ghost" size="sm" loading={downloading === 'csv'} icon={<FileSpreadsheet className="size-3.5" />} onClick={() => download('csv')}>
              Export CSV
            </Button>
            <Button size="sm" loading={downloading === 'json'} icon={<FileJson className="size-3.5" />} onClick={() => download('json')}>
              Export JSON
            </Button>
          </>
        }
      />

      {/* report summary */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card padding="lg">
          <SectionHeading title="Register snapshot" eyebrow="Current state" />
          <div className="mt-3 space-y-1.5">
            {[
              ['Total complaints', formatNumber(overview.data?.total_complaints ?? 0)],
              ['Open + in progress', formatNumber((overview.data?.open_complaints ?? 0) + (overview.data?.in_progress_complaints ?? 0))],
              ['Resolved', formatNumber(overview.data?.resolved_complaints ?? 0)],
              ['Reopened', formatNumber(overview.data?.reopened_complaints ?? 0)],
              ['Repeat rate', `${(overview.data?.repeat_rate ?? 0).toFixed(1)}%`],
              ['Synthetic share', `${(overview.data?.synthetic_share ?? 0).toFixed(0)}%`],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between border-b border-[color:var(--border)] pb-1.5 text-[0.76rem] last:border-0 last:pb-0">
                <span className="text-muted">{label}</span>
                <span className="mono font-semibold">{value}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[0.66rem] leading-relaxed text-faint">
            Exports include every filtered row with category, department, district, status, priority and reopen count.
          </p>
        </Card>

        <Card padding="lg">
          <SectionHeading title="Category composition" eyebrow="Distribution" />
          <DonutChart
            data={(categories.data?.buckets ?? []).map((b) => ({ label: b.label, value: b.value }))}
            height={220}
            innerRadius={50}
            outerRadius={78}
            centerLabel="records"
            centerValue={formatNumber(overview.data?.total_complaints ?? 0)}
          />
        </Card>

        <Card padding="lg">
          <SectionHeading title="Status distribution" eyebrow="Workflow" />
          <div className="mt-3">
            <DistributionBarChart
              data={(statusMix.data?.buckets ?? []).map((b) => ({ label: b.label, value: b.value }))}
              height={200}
              color="#6366f1"
            />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card padding="lg">
          <SectionHeading title="District spread" eyebrow="Coverage" />
          <div className="mt-3">
            <DistributionBarChart
              data={(districts.data?.buckets ?? []).map((b) => ({ label: b.label, value: b.value }))}
              horizontal
              height={210}
              labelWidth={84}
              color="#22d3ee"
            />
          </div>
        </Card>
        <Card padding="lg">
          <SectionHeading title="Category intensity" eyebrow="Radar" />
          <CategoryRadarChart
            data={(categories.data?.buckets ?? []).map((b) => ({ label: b.label, value: b.value }))}
            height={240}
          />
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
            {(categories.data?.buckets ?? []).map((bucket) => (
              <span key={bucket.label} className="flex items-center gap-1.5 text-[0.64rem] text-muted">
                <span className="size-1.5 rounded-full" style={{ background: categoryColor(bucket.label) }} />
                {bucket.label}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* admin panel */}
      {isAdmin && (
        <Card padding="lg">
          <SectionHeading
            title="User directory"
            eyebrow="Administration"
            description="Accounts that can access this console, with role and last sign-in."
            action={<span className="chip border border-[color:var(--border-strong)] text-muted"><Users className="size-3" /> {users.data?.length ?? 0} accounts</span>}
          />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-[0.76rem]">
              <thead>
                <tr className="border-b border-[color:var(--border)] text-[0.62rem] uppercase tracking-wide text-faint">
                  <th className="py-2 font-semibold">Name</th>
                  <th className="py-2 font-semibold">Email</th>
                  <th className="py-2 font-semibold">Role</th>
                  <th className="py-2 font-semibold">Department</th>
                  <th className="py-2 font-semibold">Last sign-in</th>
                </tr>
              </thead>
              <tbody>
                {(users.data ?? []).map((account) => (
                  <tr key={account.id} className="border-b border-[color:var(--border)] last:border-0">
                    <td className="py-2 font-medium">
                      {account.full_name}
                      {account.email === user?.email && <span className="ml-1.5 text-[0.6rem] text-brand-500">(you)</span>}
                    </td>
                    <td className="py-2 text-muted">{account.email}</td>
                    <td className="py-2">
                      <span className={`chip border ${account.role === 'administrator' ? 'border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300' : 'border-[color:var(--border-strong)] text-muted'}`}>
                        {account.role}
                      </span>
                    </td>
                    <td className="py-2 text-muted">{account.department ?? '—'}</td>
                    <td className="py-2 text-faint">{account.last_login_at ? relativeTime(account.last_login_at) : 'never'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* audit trail */}
      <Card padding="lg">
        <SectionHeading
          title="Audit trail"
          eyebrow={isAdmin ? 'Full log' : 'Restricted'}
          description="Every create, update, delete, analysis and review is recorded with the acting account."
          action={<span className="chip border border-[color:var(--border-strong)] text-muted"><ShieldCheck className="size-3" /> tamper-evident log</span>}
        />
        <div className="mt-3">
          {!isAdmin ? (
            <EmptyState
              icon={<ScrollText className="size-5" />}
              title="Audit log requires administrator access"
              description="Officers can act in the console; only administrators can read the full audit history."
            />
          ) : audit.loading && !audit.data ? (
            <ListSkeleton rows={5} />
          ) : !audit.data?.length ? (
            <p className="py-8 text-center text-xs text-muted">No audit entries recorded yet.</p>
          ) : (
            <div className="max-h-[28rem] space-y-1.5 overflow-y-auto pr-1">
              {audit.data.map((entry, index) => (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(index * 0.015, 0.2) }}
                  className="flex flex-wrap items-center gap-2 rounded-md border border-[color:var(--border)] px-2.5 py-1.5 text-[0.72rem]"
                >
                  <span className="chip border border-[color:var(--border-strong)] text-[0.6rem] text-muted">{entry.action}</span>
                  <span className="text-muted">{entry.entity}{entry.entity_id ? ` · ${entry.entity_id}` : ''}</span>
                  {entry.detail && <span className="truncate text-faint">({entry.detail})</span>}
                  <span className="ml-auto shrink-0 text-[0.64rem] text-faint">
                    {entry.actor_email ?? 'system'} · {formatDateTime(entry.created_at)}
                  </span>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card padding="lg" className="border-brand-500/25">
        <div className="flex items-start gap-2.5">
          <Activity className="mt-0.5 size-4 shrink-0 text-brand-500" />
          <div>
            <p className="text-[0.8rem] font-semibold">API documentation</p>
            <p className="mt-1 text-[0.74rem] leading-relaxed text-muted">
              The full interactive OpenAPI reference is served by the backend at{' '}
              <a href="/api/docs" target="_blank" rel="noreferrer" className="font-medium text-brand-500 hover:underline">
                /api/docs
              </a>{' '}
              and the raw schema at{' '}
              <a href="/api/openapi.json" target="_blank" rel="noreferrer" className="font-medium text-brand-500 hover:underline">
                /api/openapi.json
              </a>
              . Every endpoint shown there is the one this console calls.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}
