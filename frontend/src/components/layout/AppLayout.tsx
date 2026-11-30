import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { Sidebar, Topbar } from '@/components/layout/Shell'

const TITLES: Record<string, string> = {
  '/app': 'Command Overview',
  '/app/complaints': 'Complaint Register',
  '/app/intelligence': 'AI Complaint Intelligence',
  '/app/duplicates': 'Repeat Complaint Detection',
  '/app/root-causes': 'Root-Cause Laboratory',
  '/app/districts': 'District Analytics',
  '/app/recommendations': 'Preventive Action Board',
  '/app/reports': 'Reports & Audit Trail',
}

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  const base = location.pathname.startsWith('/app/complaints/')
    ? '/app/complaints'
    : location.pathname
  const title = TITLES[base] ?? 'GrievanceIQ'

  return (
    <div className="flex min-h-screen bg-[color:var(--surface)]">
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobile={() => setMobileOpen(true)} title={title} />
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 px-4 py-5 sm:px-6 sm:py-6"
        >
          <Outlet />
        </motion.main>
        <footer className="border-t border-[color:var(--border)] px-4 py-4 text-[0.68rem] text-faint sm:px-6">
          GrievanceIQ · Demonstration build · All records are synthetic. AI output is decision support and requires
          human review before administrative action.
        </footer>
      </div>
    </div>
  )
}
