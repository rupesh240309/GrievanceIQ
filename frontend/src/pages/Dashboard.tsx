import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  Filter,
  Flame,
  GitBranch,
  Layers,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { api, type AnalyticsResponse, type Bucket, type Overview, type RootCause } from '@/lib/api'
import { useApi } from '@/lib/hooks'
import { KpiCard } from '@/components/ui/AnimatedNumber'
import { Card, SectionHeading } from '@/components/ui/Card'
import { ChartSkeleton, ErrorState, ListSkeleton, StatSkeleton } from '@/components/ui/Skeleton'
import { Button } from '@/components/ui/Button'
import {
  CategoryRadarChart,
  DistributionBarChart,
  DonutChart,
  ReopenedLineChart,
  TrendAreaChart,
} from '@/components/charts/Charts'
import { useAuth } from '@/context/AuthContext'
import { PageHeader } from '@/components/layout/Shell'
import { categoryColor, formatNumber, formatPercent, formatMonthLabel } from '@/lib/utils'

const RANGES = [
  { label: 'All time', days: 0 },
  { label: 'Last 90 days', days: 90 },
  { label: 'Last 30 days', days: 30 },
  { label: 'Last 7 days', days: 7 },
]

const DISTRICTS = ['Bhopal', 'Indore', 'Jabalpur', 'Chhindwara', 'Seoni']
const CATEGORIES = ['Water Supply', 'Electricity', 'Roads', 'Sanitation', 'Healthcare', 'Public Distribution']

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [rangeDays, setRangeDays] = useState(0)
  const [district, setDistrict] = useState('')
  const [category, setCategory] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  const dateFrom = useMemo(() => {
    if (!rangeDays) return undefined
    return new Date(Date.now() - rangeDays * 86400000).toISOString()
  }, [rangeDays])

  const filters = useMemo(
    () => ({ date_from: dateFrom, district: district || undefined, category: category || undefined }),
    [dateFrom, district, category],
  )

  const overview = useApi<Overview>(() => api.overview(filters), [dateFrom, district, category])
  const trends = useApi<AnalyticsResponse>(() => api.trends({ district: district || undefined, category: category || undefined }), [district, category])
  const districts = useApi<AnalyticsResponse>(() => api.districts(), [])
  const categories = useApi<AnalyticsResponse>(() => api.categories(), [])
  const departments = useApi<AnalyticsResponse>(() => api.departments(), [])
  const statusMix = useApi<AnalyticsResponse>(() => api.statusBreakdown(), [])
  const reopened = useApi<AnalyticsResponse>(() => api.reopened(), [])
  const patterns = useApi(() => api.patterns({ limit: 4 }), [])

  const activeFilters = [district && `District: ${district}`, category && `Category: ${category}`, rangeDays && `${rangeDays}d window`].filter(Boolean)

  const data = overview.data

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`${user?.role === 'administrator' ? 'Administrator' : 'Officer'} workspace`}
        title={`Good to see you, ${user?.full_name?.split(' ')[0] ?? 'Officer'}`}
        description="Live grievance intelligence computed from the complaint register. Every figure below is derived from PostgreSQL — nothing is hard-coded."
        icon={<Sparkles className="size-[1.1rem]" />}
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<RefreshCw className={`size-3.5 ${overview.loading ? 'animate-spin' : ''}`} />}
              onClick={() => {
                overview.refetch()
                trends.refetch()
                districts.refetch()
                reopened.refetch()
              }}
            >
              Refresh
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<Filter className="size-3.5" />}
              onClick={() => setShowFilters((prev) => !prev)}
            >
              Filters
              {activeFilters.length > 0 && (
                <span className="ml-1 rounded-full bg-brand-500 px-1.5 text-[0.62rem] text-white">
                  {activeFilters.length}
                </span>
              )}
            </Button>
            <Button
              size="sm"
              icon={<ArrowUpRight className="size-3.5" />}
              onClick={() => navigate('/app/intelligence')}
            >
              Analyse complaint
            </Button>
          </>
        }
      />

      {/* filter bar */}
      {showFilters && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden">
          <Card padding="sm" className="flex flex-wrap items-end gap-3">
            <div className="min-w-[9rem] flex-1">
              <label className="label" htmlFor="filter-range">Date range</label>
              <select id="filter-range" className="input" value={rangeDays} onChange={(e) => setRangeDays(Number(e.target.value))}>
                {RANGES.map((range) => (
                  <option key={range.label} value={range.days}>{range.label}</option>
                ))}
              </select>
            </div>
            <div className="min-w-[9rem] flex-1">
              <label className="label" htmlFor="filter-district">District</label>
              <select id="filter-district" className="input" value={district} onChange={(e) => setDistrict(e.target.value)}>
                <option value="">All districts</option>
                {DISTRICTS.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <div className="min-w-[9rem] flex-1">
              <label className="label" htmlFor="filter-category">Category</label>
              <select id="filter-category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {CATEGORIES.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <Button
              variant="subtle"
              size="sm"
              icon={<X className="size-3.5" />}
              onClick={() => { setRangeDays(0); setDistrict(''); setCategory('') }}
            >
              Clear
            </Button>
          </Card>
        </motion.div>
      )}

      {/* KPI grid */}
      {overview.loading && !overview.data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <StatSkeleton key={i} />)}
        </div>
      ) : overview.error ? (
        <ErrorState message={overview.error.message} onRetry={overview.refetch} />
      ) : data ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard
            label="Total complaints"
            value={data.total_complaints}
            icon={<ClipboardList className="size-4" />}
            accent="#22d3ee"
            hint={`${formatNumber(data.under_review_complaints)} under review`}
            delay={0}
            onClick={() => navigate('/app/complaints')}
          />
          <KpiCard
            label="Open complaints"
            value={data.open_complaints + data.in_progress_complaints}
            icon={<Layers className="size-4" />}
            accent="#6366f1"
            hint={`${formatNumber(data.in_progress_complaints)} in progress`}
            delay={0.04}
            onClick={() => navigate('/app/complaints?status=Open')}
          />
          <KpiCard
            label="Resolved complaints"
            value={data.resolved_complaints}
            icon={<CheckCircle2 className="size-4" />}
            accent="#34d399"
            hint={data.avg_resolution_days !== null ? `Avg ${data.avg_resolution_days}d to resolve` : 'No resolved records yet'}
            delay={0.08}
            onClick={() => navigate('/app/complaints?status=Resolved')}
          />
          <KpiCard
            label="Reopened complaints"
            value={data.reopened_complaints}
            icon={<RotateCcw className="size-4" />}
            accent="#fb7185"
            hint="Closed then relapsed"
            delay={0.12}
            onClick={() => navigate('/app/complaints?status=Reopened')}
          />
          <KpiCard
            label="Repeat complaint rate"
            value={data.repeat_rate}
            decimals={1}
            suffix="%"
            icon={<Copy className="size-4" />}
            accent="#a78bfa"
            hint="Share of corpus with a reopen"
            delay={0.16}
            onClick={() => navigate('/app/duplicates')}
          />
          <KpiCard
            label="Recurring issue patterns"
            value={data.recurring_patterns}
            icon={<GitBranch className="size-4" />}
            accent="#fbbf24"
            hint={`${formatNumber(data.high_priority_open)} high-priority still open`}
            delay={0.2}
            onClick={() => navigate('/app/root-causes')}
          />
        </div>
      ) : null}

      {/* charts row 1 */}
      <div className="grid gap-4 xl:grid-cols-3">
        {trends.loading && !trends.data ? (
          <div className="xl:col-span-2"><ChartSkeleton /></div>
        ) : (
          <Card className="xl:col-span-2" padding="lg">
            <SectionHeading
              title="Complaint volume trend"
              description="Monthly intake, resolutions and relapses from the live register."
              eyebrow="Temporal view"
              action={
                trends.data?.series.length ? (
                  <span className="chip border border-[color:var(--border-strong)] text-muted">
                    <CalendarRange className="size-3" /> {trends.data.series.length} months
                  </span>
                ) : null
              }
            />
            <div className="mt-4">
              {trends.data?.series.length ? (
                <TrendAreaChart
                  data={trends.data.series}
                  series={[
                    { key: 'total', name: 'Total', color: '#6366f1' },
                    { key: 'resolved', name: 'Resolved', color: '#34d399' },
                    { key: 'reopened', name: 'Reopened', color: '#fb7185' },
                  ]}
                />
              ) : (
                <p className="py-16 text-center text-xs text-muted">No trend data for this selection.</p>
              )}
            </div>
          </Card>
        )}

        {categories.loading && !categories.data ? (
          <ChartSkeleton height={200} />
        ) : (
          <Card padding="lg">
            <SectionHeading title="Category mix" eyebrow="Composition" />
            <DonutChart
              data={(categories.data?.buckets ?? []).map((b: Bucket) => ({ label: b.label, value: b.value }))}
              centerLabel="total"
              centerValue={formatNumber(categories.data?.buckets.reduce((sum, b) => sum + b.value, 0) ?? 0)}
              height={255}
            />
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
              {(categories.data?.buckets ?? []).map((bucket) => (
                <div key={bucket.label} className="flex items-center gap-1.5 text-[0.7rem]">
                  <span className="size-1.5 rounded-full" style={{ background: categoryColor(bucket.label) }} />
                  <span className="truncate text-muted">{bucket.label}</span>
                  <span className="ml-auto font-medium tabular-nums">{bucket.value}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      {/* charts row 2 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card padding="lg">
          <SectionHeading
            title="Complaints by district"
            eyebrow="Geography"
            description="Click a bar label to open the district intelligence page."
          />
          <div className="mt-4">
            {districts.loading && !districts.data ? (
              <div className="skeleton h-[250px] w-full" />
            ) : (
              <DistributionBarChart
                data={(districts.data?.buckets ?? []).map((b) => ({ label: b.label, value: b.value }))}
                horizontal
                color="#22d3ee"
                height={250}
                labelWidth={84}
              />
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(districts.data?.buckets ?? []).map((bucket) => (
              <Link
                key={bucket.label}
                to={`/app/complaints?district=${encodeURIComponent(bucket.label)}`}
                className="chip border border-[color:var(--border-strong)] text-muted transition hover:border-brand-500/40 hover:text-[color:var(--text)]"
              >
                <Building2 className="size-2.5" />
                {bucket.label}
                {bucket.extra?.reopen_rate !== undefined && (
                  <span className="text-rose-500">{formatPercent(Number(bucket.extra.reopen_rate))}</span>
                )}
              </Link>
            ))}
          </div>
        </Card>

        <Card padding="lg">
          <SectionHeading
            title="Department load"
            eyebrow="Accountability"
            description="Complaint ownership and reopen pressure per department."
          />
          <div className="mt-4">
            {departments.loading && !departments.data ? (
              <div className="skeleton h-[250px] w-full" />
            ) : departments.data?.buckets.length ? (
              <DistributionBarChart
                data={departments.data.buckets.map((b) => ({
                  label: String(b.label).replace(/\s*\(.*?\)/, '').replace('Municipal Corporation - ', 'MC - '),
                  value: b.value,
                }))}
                horizontal
                height={250}
                labelWidth={150}
                color="#8b5cf6"
              />
            ) : (
              <p className="py-16 text-center text-xs text-muted">No department data.</p>
            )}
          </div>
        </Card>

        <Card padding="lg">
          <SectionHeading
            title="Resolution status"
            eyebrow="Workflow"
            description="Distribution across the five-stage complaint lifecycle."
          />
          <div className="mt-4">
            {statusMix.loading && !statusMix.data ? (
              <div className="skeleton h-[240px] w-full" />
            ) : (
              <DistributionBarChart
                data={(statusMix.data?.buckets ?? []).map((b) => ({ label: b.label, value: b.value }))}
                height={240}
                color="#6366f1"
              />
            )}
          </div>
        </Card>

        <Card padding="lg">
          <SectionHeading
            title="Reopened complaint trend"
            eyebrow="Relapse watch"
            description="Reopens per month against the reopen rate as a share of intake."
          />
          <div className="mt-4">
            {reopened.loading && !reopened.data ? (
              <div className="skeleton h-[240px] w-full" />
            ) : reopened.data?.series.length ? (
              <ReopenedLineChart data={reopened.data.series} height={240} />
            ) : (
              <p className="py-16 text-center text-xs text-muted">No reopen data yet.</p>
            )}
          </div>
        </Card>
      </div>

      {/* patterns + radar */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2" padding="lg">
          <SectionHeading
            title="Live recurring patterns"
            eyebrow="TF-IDF clustering"
            description="Connected components of complaints above the similarity threshold."
            action={
              <Link to="/app/root-causes" className="btn btn-ghost btn-sm">
                Open lab <ArrowUpRight className="size-3.5" />
              </Link>
            }
          />
          <div className="mt-4">
            {patterns.loading && !patterns.data ? (
              <ListSkeleton rows={3} />
            ) : patterns.data?.clusters.length ? (
              <div className="space-y-2">
                {patterns.data.clusters.slice(0, 4).map((cluster, index) => (
                  <motion.div
                    key={cluster.cluster_id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.06 }}
                    className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/50 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mono chip border border-brand-500/25 bg-brand-500/10 text-brand-600 dark:text-brand-300">
                        {cluster.cluster_id}
                      </span>
                      <span className="text-[0.8rem] font-semibold">{cluster.category}</span>
                      <span className="text-[0.7rem] text-muted">· {cluster.district}</span>
                      <span className="ml-auto flex items-center gap-2 text-[0.68rem] text-muted">
                        <span>{cluster.size} linked</span>
                        <span className="text-cyan-500">{cluster.max_similarity.toFixed(2)} max sim</span>
                        {cluster.reopened > 0 && <span className="text-rose-500">{cluster.reopened} reopened</span>}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {cluster.keywords.slice(0, 6).map((keyword) => (
                        <span key={keyword} className="chip border border-[color:var(--border)] text-[0.62rem] text-muted">
                          {keyword}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <p className="py-10 text-center text-xs text-muted">No clusters above the current threshold.</p>
            )}
          </div>
        </Card>

        <Card padding="lg">
          <SectionHeading title="Category intensity" eyebrow="Radar" />
          <div className="mt-2">
            <CategoryRadarChart
              data={(categories.data?.buckets ?? []).map((b) => ({ label: b.label, value: b.value }))}
              height={260}
            />
          </div>
        </Card>
      </div>

      {/* priority alerts */}
      <Card padding="lg">
        <SectionHeading
          title="Highest-evidence issues needing attention"
          eyebrow="Triage"
          description="Ranked by evidence strength across volume, relapse, similarity cohesion and recency."
          action={
            <Link to="/app/recommendations" className="btn btn-ghost btn-sm">
              <Download className="size-3.5" /> Preventive board
            </Link>
          }
        />
        <div className="mt-4">
          {patterns.loading && !patterns.data ? (
            <ListSkeleton rows={2} />
          ) : patterns.data?.issues.length ? (
            <div className="grid gap-2.5 md:grid-cols-2">
              {patterns.data.issues.slice(0, 4).map((issue: RootCause) => (
                <div
                  key={issue.issue_key}
                  className="rounded-lg border border-[color:var(--border)] p-3 transition hover:border-brand-500/35"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[0.8rem] font-semibold">{issue.title}</p>
                      <p className="mt-0.5 text-[0.68rem] text-muted">
                        {issue.category} · {issue.locality ?? issue.district}
                      </p>
                    </div>
                    <span className="chip shrink-0 border border-orange-500/25 bg-orange-500/10 text-orange-600 dark:text-orange-300">
                      <Flame className="size-2.5" /> {Math.round(issue.evidence_strength * 100)}%
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.66rem] text-faint">
                    <span className="flex items-center gap-1"><ClipboardList className="size-2.5" />{issue.complaint_count} linked</span>
                    <span className="flex items-center gap-1"><RotateCcw className="size-2.5" />{issue.reopened_count} reopened</span>
                    <span className="flex items-center gap-1">
                      {issue.trend === 'rising' ? <TrendingUp className="size-2.5 text-rose-500" /> : <TrendingUp className="size-2.5 rotate-90 text-emerald-500" />}
                      {issue.trend}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-[0.7rem] leading-relaxed text-muted">
                    {issue.hypotheses[0]?.cause}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <AlertTriangle className="size-5 text-amber-500" />
              <p className="text-xs text-muted">No recurring issue has enough evidence yet.</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
