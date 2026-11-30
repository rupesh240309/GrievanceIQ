import { useEffect, useRef, useState } from 'react'
import { animate, motion, useInView, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'

interface AnimatedNumberProps {
  value: number
  duration?: number
  decimals?: number
  prefix?: string
  suffix?: string
  className?: string
}

/** Counts up to `value` once the element scrolls into view. */
export function AnimatedNumber({
  value,
  duration = 1.15,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
}: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const reduced = useReducedMotion()
  const [display, setDisplay] = useState(reduced ? value : 0)

  useEffect(() => {
    if (!inView) return
    if (reduced) {
      setDisplay(value)
      return
    }
    const controls = animate(0, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(latest),
    })
    return () => controls.stop()
  }, [inView, value, duration, reduced])

  const formatted = display.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}

interface KpiCardProps {
  label: string
  value: number
  decimals?: number
  suffix?: string
  prefix?: string
  hint?: string
  icon: React.ReactNode
  accent: string
  delta?: number | null
  deltaLabel?: string
  onClick?: () => void
  delay?: number
}

export function KpiCard({
  label,
  value,
  decimals = 0,
  suffix,
  prefix,
  hint,
  icon,
  accent,
  delta,
  deltaLabel,
  onClick,
  delay = 0,
}: KpiCardProps) {
  const Wrapper = onClick ? 'button' : 'div'
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      <Wrapper
        onClick={onClick}
        className={cn(
          'card card-hover group relative w-full overflow-hidden p-5 text-left',
          onClick && 'cursor-pointer',
        )}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full opacity-[0.13] blur-2xl transition-opacity group-hover:opacity-25"
          style={{ background: accent }}
        />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.09em] text-faint">{label}</p>
            <div className="mt-2 flex items-baseline gap-1">
              <AnimatedNumber
                value={value}
                decimals={decimals}
                suffix={suffix}
                prefix={prefix}
                className="text-[1.7rem] font-semibold leading-none tracking-tight"
              />
            </div>
          </div>
          <span
            className="grid size-9 shrink-0 place-items-center rounded-xl border"
            style={{
              color: accent,
              borderColor: `${accent}33`,
              background: `${accent}14`,
            }}
          >
            {icon}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-2 text-[0.72rem]">
          {delta !== undefined && delta !== null && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold',
                delta >= 0
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
              )}
            >
              {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}%
            </span>
          )}
          <span className="truncate text-muted">{deltaLabel ?? hint}</span>
        </div>
      </Wrapper>
    </motion.div>
  )
}
