import { useId } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTheme } from '@/context/ThemeContext'
import { CATEGORY_COLORS, CHART_SERIES_COLORS, formatMonthLabel, formatNumber } from '@/lib/utils'

function useChartTheme() {
  const { theme } = useTheme()
  const dark = theme === 'dark'
  return {
    dark,
    grid: dark ? 'rgba(148,163,216,0.10)' : 'rgba(16,20,38,0.07)',
    axis: dark ? '#6c7695' : '#8b93ab',
    tooltipBg: dark ? 'rgba(11,16,32,0.96)' : 'rgba(255,255,255,0.98)',
    tooltipBorder: dark ? 'rgba(148,163,216,0.22)' : 'rgba(16,20,38,0.12)',
    text: dark ? '#eef1fb' : '#101426',
  }
}

export function ChartTooltip({
  active,
  payload,
  label,
  suffix = '',
}: any) {
  const t = useChartTheme()
  if (!active || !payload?.length) return null
  return (
    <div
      className="rounded-xl border px-3 py-2 text-xs shadow-xl backdrop-blur"
      style={{ background: t.tooltipBg, borderColor: t.tooltipBorder, color: t.text }}
    >
      {label !== undefined && (
        <p className="mb-1 text-[0.68rem] font-semibold uppercase tracking-wide text-muted">{label}</p>
      )}
      {payload.map((entry: any, index: number) => (
        <div key={index} className="flex items-center gap-2 py-0.5">
          <span
            className="size-2 rounded-full"
            style={{ background: entry.color || entry.payload?.fill || CHART_SERIES_COLORS[index] }}
          />
          <span className="text-muted">{entry.name || 'Value'}</span>
          <span className="ml-auto font-semibold tabular-nums">
            {typeof entry.value === 'number' ? formatNumber(entry.value) : entry.value}
            {suffix}
          </span>
        </div>
      ))}
    </div>
  )
}

/* --------------------------------------------------------------- Area chart */
export function TrendAreaChart({
  data,
  height = 260,
  series,
}: {
  data: Array<{ label: string; values: Record<string, number> }>
  height?: number
  series: Array<{ key: string; name: string; color: string }>
}) {
  const t = useChartTheme()
  const gradientId = useId().replace(/:/g, '')
  const rows = data.map((point) => ({
    label: formatMonthLabel(point.label),
    ...point.values,
  }))

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={rows} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
        <defs>
          {series.map((entry, index) => (
            <linearGradient key={entry.key} id={`${gradientId}-${index}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={entry.color} stopOpacity={0.32} />
              <stop offset="100%" stopColor={entry.color} stopOpacity={0.01} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke={t.grid} strokeDasharray="3 6" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: t.axis }}
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
          minTickGap={18}
        />
        <YAxis tick={{ fontSize: 11, fill: t.axis }} axisLine={false} tickLine={false} width={44} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: t.grid, strokeWidth: 1 }} />
        <Legend
          iconType="circle"
          iconSize={7}
          wrapperStyle={{ fontSize: 11, color: t.axis, paddingTop: 8 }}
        />
        {series.map((entry, index) => (
          <Area
            key={entry.key}
            type="monotone"
            dataKey={entry.key}
            name={entry.name}
            stroke={entry.color}
            strokeWidth={2}
            fill={`url(#${gradientId}-${index})`}
            activeDot={{ r: 4, strokeWidth: 0 }}
            animationDuration={900}
            animationEasing="ease-out"
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

/* ------------------------------------------------------------ Bar charts */
export function DistributionBarChart({
  data,
  height = 260,
  horizontal = false,
  colored = false,
  color = '#6366f1',
  labelWidth = 96,
}: {
  data: Array<{ label: string; value: number }>
  height?: number
  horizontal?: boolean
  colored?: boolean
  color?: string
  labelWidth?: number
}) {
  const t = useChartTheme()
  if (horizontal) {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={t.grid} strokeDasharray="3 6" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: t.axis }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={labelWidth}
            tick={{ fontSize: 11, fill: t.axis }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: t.grid }} />
          <Bar dataKey="value" name="Complaints" radius={[0, 6, 6, 0]} animationDuration={820} barSize={16}>
            {data.map((entry, index) => (
              <Cell key={entry.label} fill={colored ? CATEGORY_COLORS[entry.label] ?? color : color} fillOpacity={0.88 - index * 0.03} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={t.grid} strokeDasharray="3 6" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: t.axis }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: t.axis }} axisLine={false} tickLine={false} width={44} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: t.grid }} />
        <Bar dataKey="value" name="Complaints" radius={[6, 6, 0, 0]} animationDuration={820} maxBarSize={48}>
          {data.map((entry) => (
            <Cell key={entry.label} fill={colored ? CATEGORY_COLORS[entry.label] ?? color : color} fillOpacity={0.9} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/* -------------------------------------------------------------- Donut */
export function DonutChart({
  data,
  height = 250,
  innerRadius = 58,
  outerRadius = 88,
  centerLabel,
  centerValue,
}: {
  data: Array<{ label: string; value: number }>
  height?: number
  innerRadius?: number
  outerRadius?: number
  centerLabel?: string
  centerValue?: string
}) {
  const t = useChartTheme()
  const total = data.reduce((sum, item) => sum + item.value, 0)
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius={innerRadius}
            outerRadius={outerRadius}
            paddingAngle={2}
            stroke="none"
            animationDuration={900}
          >
            {data.map((entry) => (
              <Cell key={entry.label} fill={CATEGORY_COLORS[entry.label] ?? '#8b5cf6'} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }: any) => {
              if (!active || !payload?.length) return null
              const item = payload[0]
              return (
                <div
                  className="rounded-xl border px-3 py-2 text-xs shadow-xl"
                  style={{ background: t.tooltipBg, borderColor: t.tooltipBorder, color: t.text }}
                >
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-muted">
                    {formatNumber(item.value)} complaints ·{' '}
                    {total ? ((item.value / total) * 100).toFixed(1) : '0'}%
                  </p>
                </div>
              )
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      {(centerLabel || centerValue) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tracking-tight">{centerValue}</span>
          <span className="mt-0.5 text-[0.68rem] font-medium uppercase tracking-[0.1em] text-faint">
            {centerLabel}
          </span>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------- Line chart */
export function ReopenedLineChart({
  data,
  height = 240,
}: {
  data: Array<{ label: string; values: Record<string, number> }>
  height?: number
}) {
  const t = useChartTheme()
  const rows = data.map((point) => ({
    label: formatMonthLabel(point.label),
    reopened: point.values.reopened ?? 0,
    rate: point.values.rate ?? 0,
  }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={t.grid} strokeDasharray="3 6" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: t.axis }} axisLine={false} tickLine={false} minTickGap={16} />
        <YAxis tick={{ fontSize: 11, fill: t.axis }} axisLine={false} tickLine={false} width={44} />
        <Tooltip content={<ChartTooltip />} />
        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, color: t.axis, paddingTop: 8 }} />
        <Line
          type="monotone"
          dataKey="reopened"
          name="Reopened"
          stroke="#fb7185"
          strokeWidth={2.4}
          dot={{ r: 2.5, strokeWidth: 0 }}
          activeDot={{ r: 5, strokeWidth: 0 }}
          animationDuration={900}
        />
        <Line
          type="monotone"
          dataKey="rate"
          name="Reopen rate %"
          stroke="#22d3ee"
          strokeWidth={2}
          strokeDasharray="4 4"
          dot={false}
          animationDuration={1100}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

/* -------------------------------------------------------------- Radar */
export function CategoryRadarChart({
  data,
  height = 260,
}: {
  data: Array<{ label: string; value: number }>
  height?: number
}) {
  const t = useChartTheme()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke={t.grid} />
        <PolarAngleAxis dataKey="label" tick={{ fontSize: 10, fill: t.axis }} />
        <Radar
          dataKey="value"
          name="Complaints"
          stroke="#8b5cf6"
          fill="#8b5cf6"
          fillOpacity={0.28}
          animationDuration={900}
        />
        <Tooltip content={<ChartTooltip />} />
      </RadarChart>
    </ResponsiveContainer>
  )
}

/* --------------------------------------------- Similarity mini visualiser */
export function SimilarityBars({
  value,
  threshold,
  duplicateThreshold,
}: {
  value: number
  threshold: number
  duplicateThreshold: number
}) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  const color = value >= duplicateThreshold ? '#fb7185' : value >= threshold ? '#fbbf24' : '#34d399'
  return (
    <div className="w-full">
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[color:var(--surface-sunken)]">
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}77, ${color})` }}
        />
        <span
          className="absolute inset-y-[-3px] w-px bg-[color:var(--border-strong)]"
          style={{ left: `${threshold * 100}%` }}
          title={`Similarity threshold ${(threshold * 100).toFixed(0)}%`}
        />
        <span
          className="absolute inset-y-[-3px] w-px bg-rose-400/70"
          style={{ left: `${duplicateThreshold * 100}%` }}
          title={`Duplicate threshold ${(duplicateThreshold * 100).toFixed(0)}%`}
        />
      </div>
    </div>
  )
}
