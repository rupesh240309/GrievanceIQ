import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, Compass } from 'lucide-react'
import { Logo } from '@/components/layout/Shell'

export default function NotFound() {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-5">
      <div className="pointer-events-none absolute inset-0">
        <div className="aurora" />
        <div className="absolute inset-0 bg-grid opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative w-full max-w-md text-center"
      >
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <span className="grid size-12 mx-auto place-items-center rounded-2xl border border-brand-500/25 bg-brand-500/10 text-brand-500">
          <Compass className="size-5" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">This route does not exist</h1>
        <p className="mt-2 text-[0.84rem] leading-relaxed text-muted">
          The page you requested is not part of the GrievanceIQ console. Head back to the overview to continue.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to="/app" className="btn btn-primary">
            <ArrowLeft className="size-4" /> Back to console
          </Link>
          <Link to="/" className="btn btn-ghost">
            Marketing site
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
