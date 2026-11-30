import { useMemo } from 'react'
import { motion } from 'motion/react'
import type { GraphEdge, GraphNode } from '@/lib/api'

/**
 * Deterministic radial relationship graph.
 *
 * Layout: the issue sits at the centre, district/department on the inner ring,
 * hypotheses on the middle ring and supporting complaints on the outer ring.
 * No physics simulation runs, so the picture is stable across renders and
 * cheap on mobile — only transforms and opacity are animated.
 */
const TYPE_STYLE: Record<string, { fill: string; stroke: string; text: string; label: string }> = {
  issue: { fill: 'rgba(99,102,241,0.22)', stroke: '#818cf8', text: '#c7d2fe', label: 'Recurring issue' },
  district: { fill: 'rgba(34,211,238,0.16)', stroke: '#22d3ee', text: '#a5f3fc', label: 'District' },
  department: { fill: 'rgba(139,92,246,0.16)', stroke: '#a78bfa', text: '#ddd6fe', label: 'Department' },
  hypothesis: { fill: 'rgba(251,191,36,0.16)', stroke: '#fbbf24', text: '#fde68a', label: 'Hypothesis' },
  complaint: { fill: 'rgba(52,211,153,0.14)', stroke: '#34d399', text: '#a7f3d0', label: 'Complaint' },
}

const RADIUS: Record<string, number> = {
  issue: 0,
  district: 108,
  department: 108,
  hypothesis: 176,
  complaint: 246,
}

function truncate(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

export function RootCauseGraph({
  nodes,
  edges,
  height = 420,
}: {
  nodes: GraphNode[]
  edges: GraphEdge[]
  height?: number
}) {
  const layout = useMemo(() => {
    const width = 640
    const cx = width / 2
    const cy = height / 2

    const rings: Record<string, GraphNode[]> = {}
    for (const node of nodes) {
      const radius = RADIUS[node.type] ?? 300
      ;(rings[String(radius)] ??= []).push(node)
    }

    const positioned = nodes.map((node) => {
      const radius = RADIUS[node.type] ?? 300
      if (radius === 0) return { ...node, x: cx, y: cy, radius }
      const siblings = rings[String(radius)] ?? [node]
      const index = siblings.findIndex((item) => item.id === node.id)
      const count = Math.max(siblings.length, 1)
      // Hypotheses start at the top; complaints fan out slightly offset to avoid overlap.
      const offset = radius >= 240 ? Math.PI / (count + 1) : -Math.PI / 2
      const angle = offset + (index * Math.PI * 2) / count
      return {
        ...node,
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius * 0.86,
        radius,
      }
    })

    const positions = new Map(positioned.map((node) => [node.id, node]))
    return { width, positioned, positions, cx, cy }
  }, [nodes, height])

  if (nodes.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-xs text-muted">
        No relationship data for this issue.
      </div>
    )
  }

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${layout.width} ${height}`}
        className="mx-auto h-auto w-full max-w-[42rem]"
        role="img"
        aria-label="Root-cause relationship graph"
      >
        <defs>
          <radialGradient id="rc-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx={layout.cx} cy={layout.cy} r={layout.width * 0.34} fill="url(#rc-glow)" />

        {/* concentric guide rings */}
        {[108, 176, 246].map((radius) => (
          <circle
            key={radius}
            cx={layout.cx}
            cy={layout.cy}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeDasharray="2 7"
            className="text-[color:var(--border-strong)] opacity-45"
          />
        ))}

        {/* edges */}
        <g>
          {edges.map((edge, index) => {
            const source = layout.positions.get(edge.source)
            const target = layout.positions.get(edge.target)
            if (!source || !target) return null
            return (
              <motion.line
                key={`${edge.source}-${edge.target}-${index}`}
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
                stroke="currentColor"
                strokeWidth={1}
                className="text-[color:var(--border-strong)]"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.75 }}
                transition={{ duration: 0.7, delay: 0.1 + index * 0.012 }}
              />
            )
          })}
        </g>

        {/* nodes */}
        <g>
          {layout.positioned.map((node, index) => {
            const style = TYPE_STYLE[node.type] ?? TYPE_STYLE.complaint
            const isIssue = node.type === 'issue'
            const r = isIssue ? 26 : node.type === 'hypothesis' ? 15 : 9
            const maxChars = isIssue ? 22 : node.type === 'hypothesis' ? 22 : 14
            return (
              <motion.g
                key={node.id}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.15 + index * 0.02, type: 'spring', stiffness: 320, damping: 26 }}
                style={{ transformOrigin: `${node.x}px ${node.y}px` }}
              >
                {isIssue && (
                  <circle cx={node.x} cy={node.y} r={r + 12} fill="none" stroke={style.stroke} strokeOpacity={0.35}>
                    <animate attributeName="r" values={`${r + 8};${r + 18};${r + 8}`} dur="3.6s" repeatCount="indefinite" />
                    <animate attributeName="stroke-opacity" values="0.35;0.08;0.35" dur="3.6s" repeatCount="indefinite" />
                  </circle>
                )}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={r}
                  fill={style.fill}
                  stroke={style.stroke}
                  strokeWidth={isIssue ? 1.8 : 1.3}
                />
                <text
                  x={node.x}
                  y={node.y + (isIssue ? 46 : r + 15)}
                  textAnchor="middle"
                  fontSize={isIssue ? 11 : 9}
                  fill={style.text}
                  className="font-medium"
                >
                  {truncate(node.label, maxChars)}
                </text>
                {node.type === 'hypothesis' && node.confidence !== undefined && (
                  <text x={node.x} y={node.y + 3.5} textAnchor="middle" fontSize={8} fill={style.text} opacity={0.9}>
                    {Math.round(node.confidence * 100)}%
                  </text>
                )}
              </motion.g>
            )
          })}
        </g>
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        {Object.entries(TYPE_STYLE).map(([type, style]) => (
          <span key={type} className="flex items-center gap-1.5 text-[0.62rem] text-muted">
            <span className="size-2 rounded-full border" style={{ borderColor: style.stroke, background: style.fill }} />
            {style.label}
          </span>
        ))}
      </div>
    </div>
  )
}
