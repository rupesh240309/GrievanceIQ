import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  Building2,
  Flame,
  Layers,
  MapPin,
  RotateCcw,
  TrendingUp,
} from 'lucide-react'
import { api, type AnalyticsResponse, type Overview } from '@/lib/api'
import { useApi } from '@/lib/hooks'
import { PageHeader } from '@/components/layout/Shell'
import { Card, SectionHeading } from '@/components/ui/Card'
import { DistributionBarChart, DonutChart, TrendAreaChart } from '@/components/charts/Charts'
import { KpiCard } from '@/components/ui/AnimatedNumber'
import { ChartSkeleton, ErrorState, ListSkeleton } from '@/components/ui/Skeleton'
import { categoryColor, cn, formatNumber, formatPercent } from '@/lib/utils'

const DISTRICTS = ['Bhopal', 'Indore', 'Jabalpur', 'Chhindwara', 'Seoni']

export default function Districts() {
  const [selected, setSelected] = useState('Bhopal')

  const districts = useApi<AnalyticsResponse>(() => api.districts(), [])
  const heatmap = useApi(() => api.heatmap(), [])
  const detail = useApi<Record<string, any>>(() => api.district(selected), [selected])

  const matrix = heatmap.data?.meta.matrix ?? []
  const categories = heatmap.data?.meta.categories ?? []
  const peak = heatmap.data?.meta.peak ?? 0

  const districtBuckets = districts.data?.buckets ?? []
  const totalAll = useMemo(() => districtBuckets.reduce((sum, b) => sum + b.value, 0), [districtBuckets])

  const overview = detail.data?.overview as Overview | undefined

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="District analytics"
        title="Where the same problem keeps coming back"
        description="District comparison, department distribution, recurring localities and reopen pressure — computed from the live complaint register for the five covered districts."
        icon={<Building2 className="size-[1.1rem]" />}
      />

      {/* district selector */}
      <div className="flex flex-wrap gap-1.5">
        {DISTRICTS.map((name) => {
          const bucket = districtBuckets.find((b) => b.label === name)
          const active = selected === name
          return (
            <button
              key={name}
              onClick={() => setSelected(name)}
              className={cn(
                'group flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition',
                active
                  ? 'border-brand-500/50 bg-brand-500/10'
                  : 'border-[color:var(--border)] hover:border-brand-500/30',
              )}
            >
              <span className={cn('grid size-7 place-items-center rounded-lg', active ? 'bg-brand-500/20 text-brand-500' : 'bg-[color:var(--surface-sunken)] text-faint')}>
                <MapPin className="size-3.5" />
              </span>
              <span>
                <span className="block text-[0.78rem] font-semibold leading-tight">{name}</span>
                <span className="block text-[0.64rem] text-muted">
                  {bucket ? `${formatNumber(bucket.value)} complaints` : 'no data'}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {/* heatmap */}
      <Card padding="lg">
        <SectionHeading
          title="District × category intensity"
          eyebrow="Heat grid"
          description={heatmap.data?.meta.note ?? 'Complaint volume per district and category, straight from the database.'}
        />
        <div className="mt-4 overflow-x-auto">
          {heatmap.loading && !heatmap.data ? (
            <div className="skeleton h-40 w-full" />
          ) : (
            <table className="w-full min-w-[34rem] border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="w-24 text-left text-[0.62rem] font-semibold uppercase tracking-wide text-faint">District</th>
                  {categories.map((category) => (
                    <th key={category} className="pb-1 text-center text-[0.58rem] font-semibold uppercase tracking-wide text-faint">
                      {category.replace('Public Distribution', 'PDS').replace('Water Supply', 'Water').replace(' ', '\u00a0')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map((row) => (
                  <tr key={row.district}>
                    <th scope="row" className="text-left text-[0.7rem] font-medium">
                      <button
                        onClick={() => setSelected(row.district)}
                        className={cn('transition hover:text-brand-500', selected === row.district && 'text-brand-500')}
                      >
                        {row.district}
                      </button>
                    </th>
                    {row.cells.map((cell, index) => {
                      const intensity = peak ? cell.count / peak : 0
                      return (
                        <td key={index}>
                          <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: index * 0.02 }}
                            title={`${row.district} · ${categories[index]}: ${cell.count} complaints, ${cell.reopen_share}% reopened`}
                            className="relative grid h-11 place-items-center rounded-md border border-[color:var(--border)] text-[0.68rem] font-semibold transition hover:border-brand-500/50"
                            style={{
                              background: `linear-gradient(135deg, rgba(99,102,241,${0.06 + intensity * 0.55}), rgba(34,211,238,${0.04 + intensity * 0.35}))`,
                              color: intensity > 0.55 ? '#eef1fb' : undefined,
                            }}
                          >
                            {cell.count || '·'}
                            {cell.reopen_share >= 30 && (
                              <span className="absolute right-1 top-1 size-1 rounded-full bg-rose-400" title="High reopen share" />
                            )}
                          </motion.div>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.64rem] text-faint">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-brand-500/25" /> low volume
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-sm bg-brand-500/80" /> high volume
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-rose-400" /> ≥30% reopen share
          </span>
          <span>Peak cell: {peak} complaints</span>
        </div>
      </Card>

      {/* district comparison */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card padding="lg">
          <SectionHeading title="Complaints by district" eyebrow="Comparison" description={`${formatNumber(totalAll)} total records across all districts.`} />
          <div className="mt-4">
            {districts.loading && !districts.data ? (
              <ChartSkeleton height={250} />
            ) : (
              <DistributionBarChart
                data={districtBuckets.map((b) => ({ label: b.label, value: b.value }))}
                horizontal
                color="#22d3ee"
                height={250}
                labelWidth={84}
              />
            )}
          </div>
        </Card>

        <Card padding="lg">
          <SectionHeading title="Reopen pressure by district" eyebrow="Relapse rate" description="Share of each district's complaints that were reopened after closure." />
          <div className="mt-4 space-y-2.5">
            {districts.loading && !districts.data ? (
              <ListSkeleton rows={4} />
            ) : (
              districtBuckets.map((bucket, index) => {
                const rate = Number(bucket.extra?.reopen_rate ?? 0)
                const reopened = Number(bucket.extra?.reopened ?? 0)
                return (
                  <div key={bucket.label}>
                    <div className="flex items-center justify-between text-[0.74rem]">
                      <button onClick={() => setSelected(bucket.label)} className="font-medium hover:text-brand-500">
                        {bucket.label}
                      </button>
                      <span className="flex items-center gap-2 text-muted">
                        <span className="text-rose-500">{reopened} reopened</span>
                        <span className="mono">{formatPercent(rate)}</span>
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color:var(--surface-sunken)]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(rate, 100)}%` }}
                        transition={{ delay: index * 0.07, duration: 0.8, ease: 'easeOut' }}
                        className="h-full rounded-full bg-gradient-to-r from-rose-500/70 to-rose-400"
                      />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </Card>
      </div>

      {/* selected district detail */}
      <div className="border-t border-[color:var(--border)] pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold tracking-tight">
            {selected} district intelligence
          </h3>
          <Link to={`/app/complaints?district=${encodeURIComponent(selected)}`} className="btn btn-ghost btn-sm">
            Open complaints
          </Link>
        </div>

        {detail.loading && !detail.data ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <ChartSkeleton key={i} height={80} />)}
          </div>
        ) : detail.error ? (
          <ErrorState message={detail.error.message} onRetry={detail.refetch} />
        ) : overview ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard label="Total complaints" value={overview.total_complaints} icon={<Layers className="size-4" />} accent="#22d3ee" hint={`${formatNumber(overview.open_complaints)} still open`} />
              <KpiCard label="Reopened" value={overview.reopened_complaints} icon={<RotateCcw className="size-4" />} accent="#fb7185" hint={formatPercent(overview.repeat_rate) + ' repeat rate'} delay={0.05} />
              <KpiCard label="Recurring patterns" value={overview.recurring_patterns} icon={<TrendingUp className="size-4" />} accent="#8b5cf6" hint="Locality-category groups ≥3" delay={0.1} />
              <KpiCard label="High priority open" value={overview.high_priority_open} icon={<Flame className="size-4" />} accent="#fbbf24" hint={overview.avg_resolution_days !== null ? `avg ${overview.avg_resolution_days}d to resolve` : 'no resolved records'} delay={0.15} />
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-3">
              <Card padding="lg" className="lg:col-span-2">
                <SectionHeading title={`${selected} monthly trend`} eyebrow="Volume" />
                <div className="mt-3">
                  {(detail.data?.series?.monthly ?? []).length ? (
                    <TrendAreaChart
                      data={detail.data!.series.monthly}
                      height={230}
                      series={[
                        { key: 'total', name: 'Complaints', color: '#6366f1' },
                        { key: 'reopened', name: 'Reopened', color: '#fb7185' },
                      ]}
                    />
                  ) : (
                    <p className="py-14 text-center text-xs text-muted">No monthly data for this district.</p>
                  )}
                </div>
              </Card>

              <Card padding="lg">
                <SectionHeading title="Category mix" eyebrow={selected} />
                <DonutChart
                  data={(detail.data?.buckets?.categories ?? []).map((b: { label: string; value: number }) => ({ label: b.label, value: b.value }))}
                  height={215}
                  innerRadius={48}
                  outerRadius={76}
                  centerLabel="complaints"
                  centerValue={formatNumber(overview.total_complaints)}
                />
              </Card>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <Card padding="lg">
                <SectionHeading title="Recurring localities" eyebrow="Hotspots" description="Wards generating the most complaints, with reopen counts." />
                <div className="mt-3 space-y-1.5">
                  {(detail.data?.buckets?.localities ?? []).length ? (
                    detail.data!.buckets.localities.map((item: { label: string; value: number; extra?: { reopened: number } }, index: number) => (
                      <div key={item.label} className="flex items-center gap-2 rounded-md border border-[color:var(--border)] px-2.5 py-1.5">
                        <span className="mono w-4 shrink-0 text-[0.62rem] text-faint">{index + 1}</span>
                        <span className="min-w-0 flex-1 truncate text-[0.76rem]">{item.label}</span>
                        <span className="shrink-0 text-[0.68rem] text-muted">{item.value} complaints</span>
                        {Number(item.extra?.reopened ?? 0) > 0 && (
                          <span className="shrink-0 text-[0.64rem] text-rose-500">{item.extra?.reopened} reopen</span>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-muted">No locality data.</p>
                  )}
                </div>
              </Card>

              <Card padding="lg">
                <SectionHeading title="Department distribution" eyebrow={selected} description="Which department owns the district's complaint load." />
                <div className="mt-3">
                  {(detail.data?.buckets?.departments ?? []).length ? (
                    <DistributionBarChart
                      data={detail.data!.buckets.departments.map((b: { label: string; value: number }) => ({
                        label: String(b.label).replace(/\s*\(.*?\)/, '').replace('Municipal Corporation - ', 'MC - ').slice(0, 26),
                        value: b.value,
                      }))}
                      horizontal
                      height={190}
                      labelWidth={132}
                      color="#8b5cf6"
                    />
                  ) : (
                    <p className="text-xs text-muted">No department data.</p>
                  )}
                </div>
              </Card>
            </div>

            <Card padding="lg" className="mt-4">
              <SectionHeading title="Category distribution" eyebrow={selected} />
              <div className="mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {(detail.data?.buckets?.categories ?? []).map((item: { label: string; value: number }) => (
                  <div key={item.label} className="flex items-center gap-2 text-[0.76rem]">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: categoryColor(item.label) }} />
                    <span className="min-w-0 flex-1 truncate text-muted">{item.label}</span>
                    <span className="shrink-0 font-medium tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </Card>
          </>
        ) : null}
      </div>
    </div>
  )
}
