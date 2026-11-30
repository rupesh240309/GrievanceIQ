import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  Activity,
  BarChart3,
  BrainCircuit,
  Building2,
  ChevronLeft,
  ClipboardList,
  Copy,
  GitBranch,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  Moon,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { cn, initials } from '@/lib/utils'

const NAV = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/complaints', label: 'Complaints', icon: ClipboardList },
  { to: '/app/intelligence', label: 'AI Intelligence', icon: BrainCircuit },
  { to: '/app/duplicates', label: 'Repeat Detection', icon: Copy },
  { to: '/app/root-causes', label: 'Root-Cause Lab', icon: GitBranch },
  { to: '/app/districts', label: 'District Analytics', icon: Building2 },
  { to: '/app/recommendations', label: 'Preventive Actions', icon: Lightbulb },
  { to: '/app/reports', label: 'Reports', icon: BarChart3 },
]

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-500 via-violet-500 to-cyan-500 shadow-[0_6px_18px_-6px_rgba(99,102,241,0.9)]">
        <BrainCircuit className="size-[1.15rem] text-white" strokeWidth={2.1} />
        <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.55),transparent_55%)]" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[0.95rem] font-semibold tracking-tight">
            Grievance<span className="text-brand-500 dark:text-brand-400">IQ</span>
          </span>
          <span className="mt-1 text-[0.6rem] font-medium uppercase tracking-[0.14em] text-faint">
            Grievance Intelligence
          </span>
        </span>
      )}
    </div>
  )
}

function NavItem({
  item,
  collapsed,
  onNavigate,
}: {
  item: (typeof NAV)[number]
  collapsed: boolean
  onNavigate?: () => void
}) {
  const Icon = item.icon
  return (
    <NavLink to={item.to} end={item.end} onClick={onNavigate}>
      {({ isActive }) => (
        <span
          className={cn(
            'relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.82rem] font-medium transition-colors',
            isActive
              ? 'bg-brand-500/12 text-[color:var(--text)]'
              : 'text-muted hover:bg-[color:var(--surface-sunken)] hover:text-[color:var(--text)]',
          )}
        >
          {isActive && (
            <motion.span
              layoutId="nav-active"
              className="absolute inset-y-1 left-0 w-[3px] rounded-full bg-gradient-to-b from-brand-400 to-violet-500"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            />
          )}
          <Icon
            className={cn('size-[1.05rem] shrink-0', isActive ? 'text-brand-500 dark:text-brand-400' : '')}
            strokeWidth={isActive ? 2.2 : 1.9}
          />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </span>
      )}
    </NavLink>
  )
}

export function Sidebar({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}: {
  collapsed: boolean
  setCollapsed: (value: boolean) => void
  mobileOpen: boolean
  setMobileOpen: (value: boolean) => void
}) {
  const { user, logout, isAdmin } = useAuth()
  const navigate = useNavigate()

  const content = (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-16 items-center border-b border-[color:var(--border)] px-4', collapsed ? 'justify-center' : 'justify-between')}>
        <NavLink to="/app" className="block">
          <Logo compact={collapsed} />
        </NavLink>
        {!collapsed && (
          <button
            onClick={() => setCollapsed(true)}
            className="hidden rounded-md p-1.5 text-faint transition hover:bg-[color:var(--surface-sunken)] hover:text-[color:var(--text)] lg:block"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="size-4" />
          </button>
        )}
      </div>

      <nav className="scroll-area flex-1 space-y-0.5 px-2.5 py-3">
        {!collapsed && (
          <p className="px-2 pb-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-faint">
            Intelligence
          </p>
        )}
        {NAV.map((item) => (
          <NavItem key={item.to} item={item} collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
        ))}
      </nav>

      <div className="border-t border-[color:var(--border)] p-2.5">
        {!collapsed && (
          <div className="mb-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/70 p-2.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-3.5 text-emerald-500" />
              <p className="text-[0.7rem] font-semibold">Human-in-the-loop</p>
            </div>
            <p className="mt-1 text-[0.66rem] leading-relaxed text-muted">
              AI suggests, officers decide. No record is merged or closed automatically.
            </p>
          </div>
        )}
        <div className={cn('flex items-center gap-2 rounded-lg p-1.5', collapsed && 'justify-center')}>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500/25 to-violet-500/25 text-[0.7rem] font-bold text-brand-600 dark:text-brand-300">
            {initials(user?.full_name)}
          </span>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.76rem] font-semibold">{user?.full_name}</p>
                <p className="truncate text-[0.65rem] capitalize text-faint">
                  {user?.role}
                  {isAdmin ? ' · full access' : ''}
                </p>
              </div>
              <button
                onClick={() => {
                  logout()
                  navigate('/login')
                }}
                className="rounded-md p-1.5 text-faint transition hover:bg-rose-500/10 hover:text-rose-500"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="size-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-r border-[color:var(--border)] bg-[color:var(--surface-raised)] transition-[width] duration-300 lg:block',
          collapsed ? 'w-[4.5rem]' : 'w-[16.5rem]',
        )}
      >
        {content}
        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            className="absolute -right-3 top-[4.6rem] grid size-6 place-items-center rounded-full border border-[color:var(--border-strong)] bg-[color:var(--surface)] text-faint shadow-sm transition hover:text-[color:var(--text)]"
            aria-label="Expand sidebar"
          >
            <ChevronLeft className="size-3.5 rotate-180" />
          </button>
        )}
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-navy-950/70 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="relative z-10 h-full w-[17rem] border-r border-[color:var(--border)] bg-[color:var(--surface)]"
            >
              <button
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-4 rounded-md p-1.5 text-faint"
                aria-label="Close navigation"
              >
                <X className="size-4" />
              </button>
              {content}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}

export function Topbar({
  onOpenMobile,
  title,
}: {
  onOpenMobile: () => void
  title: string
}) {
  const { theme, toggle } = useTheme()
  const { user } = useAuth()
  const location = useLocation()
  const isLive = location.pathname.startsWith('/app')

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-[color:var(--border)] bg-[color:var(--surface-glass)] px-4 backdrop-blur-xl sm:px-6">
      <button
        onClick={onOpenMobile}
        className="rounded-lg p-2 text-muted transition hover:bg-[color:var(--surface-sunken)] hover:text-[color:var(--text)] lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="size-[1.15rem]" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-[0.95rem] font-semibold tracking-tight">{title}</h1>
          {isLive && (
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[0.62rem] font-semibold text-emerald-600 sm:inline-flex dark:text-emerald-400">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
              </span>
              LIVE DATA
            </span>
          )}
        </div>
        <p className="hidden truncate text-[0.7rem] text-faint sm:block">
          Synthetic demonstration dataset · 5 districts · 6 civic categories
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        <NavLink
          to="/app/intelligence"
          className="hidden items-center gap-1.5 rounded-lg border border-[color:var(--border-strong)] px-2.5 py-1.5 text-[0.72rem] font-medium text-muted transition hover:border-brand-500/40 hover:text-[color:var(--text)] md:inline-flex"
        >
          <Sparkles className="size-3.5 text-brand-500" />
          Analyse a complaint
        </NavLink>
        <button
          onClick={toggle}
          className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-[color:var(--surface-sunken)] hover:text-[color:var(--text)]"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={theme}
              initial={{ rotate: -70, opacity: 0, scale: 0.6 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              exit={{ rotate: 70, opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.22 }}
            >
              {theme === 'dark' ? <Moon className="size-[1.05rem]" /> : <Sun className="size-[1.05rem]" />}
            </motion.span>
          </AnimatePresence>
        </button>
        <span className="ml-1 hidden items-center gap-1.5 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-sunken)] px-2 py-1.5 text-[0.68rem] text-muted xl:inline-flex">
          <Activity className="size-3 text-emerald-500" />
          {user?.department ?? 'Grievance Cell'}
        </span>
      </div>
    </header>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  icon,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: React.ReactNode
  icon?: React.ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="flex flex-wrap items-start justify-between gap-4"
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-brand-500 dark:text-brand-400">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-brand-500 dark:text-brand-400">
              {eyebrow}
            </p>
          )}
          <h2 className="mt-0.5 text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
          {description && <p className="mt-1 max-w-3xl text-[0.82rem] leading-relaxed text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </motion.div>
  )
}
