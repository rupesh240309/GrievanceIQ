import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { AlertCircle, ArrowRight, BrainCircuit, Copy, Eye, EyeOff, Loader2, Lock, Mail, User2 } from 'lucide-react'
import { api, ApiError, type Role } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { Logo } from '@/components/layout/Shell'
import { cn } from '@/lib/utils'

export default function Login({ mode }: { mode: 'login' | 'register' }) {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<Role>('officer')
  const [department, setDepartment] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [demo, setDemo] = useState<Awaited<ReturnType<typeof api.demoAccounts>> | null>(null)

  const isRegister = mode === 'register'

  useEffect(() => {
    if (user) {
      const from = (location.state as { from?: string } | null)?.from
      navigate(from ?? '/app', { replace: true })
    }
  }, [user, navigate, location.state])

  useEffect(() => {
    api.demoAccounts().then(setDemo).catch(() => setDemo(null))
  }, [])

  useEffect(() => {
    setError(null)
    setFieldErrors({})
  }, [mode])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setFieldErrors({})
    setSubmitting(true)
    try {
      if (isRegister) {
        await register({
          email: email.trim(),
          full_name: fullName.trim(),
          password,
          role,
          department: department.trim() || undefined,
        })
        toast.success('Account created', 'Welcome to the GrievanceIQ console.')
      } else {
        const loggedIn = await login(email.trim(), password)
        toast.success(`Welcome back, ${loggedIn.full_name.split(' ')[0]}`, 'Signed in to the intelligence console.')
      }
      navigate((location.state as { from?: string } | null)?.from ?? '/app', { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        if (err.errors?.length) {
          const map: Record<string, string> = {}
          for (const item of err.errors) map[item.field] = item.message
          setFieldErrors(map)
        }
      } else {
        setError('Unexpected error. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  function fillDemo(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail)
    setPassword(demoPassword)
    setError(null)
  }

  return (
    <div className="relative grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* --------------------------------------------------- brand panel */}
      <div className="relative hidden overflow-hidden border-r border-[color:var(--border)] bg-[color:var(--surface-sunken)] p-10 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0">
          <div className="aurora" />
          <div className="absolute inset-0 bg-grid opacity-60 [mask-image:radial-gradient(ellipse_at_30%_20%,black,transparent_70%)]" />
        </div>
        <Link to="/" className="relative">
          <Logo />
        </Link>

        <div className="relative max-w-md">
          <h2 className="text-balance text-[2rem] font-semibold leading-tight tracking-[-0.025em]">
            Stop counting the same complaint <span className="text-gradient">ten times.</span>
          </h2>
          <p className="mt-4 text-[0.86rem] leading-relaxed text-muted">
            GrievanceIQ clusters repeat grievances, surfaces evidence-backed root-cause hypotheses and turns them into
            preventive actions an officer can own.
          </p>

          <div className="mt-8 space-y-2.5">
            {[
              { icon: Copy, text: 'TF-IDF + cosine similarity repeat detection' },
              { icon: BrainCircuit, text: 'Supervised category & priority intelligence' },
              { icon: Lock, text: 'Role-based access with a full audit trail' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-2.5 text-[0.8rem] text-muted">
                <span className="grid size-7 place-items-center rounded-lg border border-[color:var(--border-strong)] bg-[color:var(--surface-raised)]">
                  <item.icon className="size-3.5 text-brand-500 dark:text-brand-400" />
                </span>
                {item.text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[0.68rem] text-faint">
          Demonstration build · synthetic data · AI output requires human review.
        </p>
      </div>

      {/* ------------------------------------------------------ form panel */}
      <div className="relative flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-7 lg:hidden">
            <Link to="/">
              <Logo />
            </Link>
          </div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <h1 className="text-xl font-semibold tracking-tight">
              {isRegister ? 'Create your officer account' : 'Sign in to the console'}
            </h1>
            <p className="mt-1.5 text-[0.82rem] text-muted">
              {isRegister
                ? 'The first account created becomes the administrator.'
                : 'Use your government credentials or the seeded demo accounts below.'}
            </p>
          </motion.div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-[0.78rem] text-rose-600 dark:text-rose-300"
                role="alert"
              >
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}

            {isRegister && (
              <div>
                <label htmlFor="fullName" className="label">
                  Full name
                </label>
                <div className="relative">
                  <User2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                  <input
                    id="fullName"
                    className="input pl-9"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="District Officer Name"
                    required
                    minLength={2}
                    autoComplete="name"
                  />
                </div>
                {fieldErrors.full_name && <p className="mt-1 text-[0.7rem] text-rose-500">{fieldErrors.full_name}</p>}
              </div>
            )}

            <div>
              <label htmlFor="email" className="label">
                Official email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                <input
                  id="email"
                  type="email"
                  className="input pl-9"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="officer@grievanceiq.gov.in"
                  required
                  autoComplete="email"
                />
              </div>
              {fieldErrors.email && <p className="mt-1 text-[0.7rem] text-rose-500">{fieldErrors.email}</p>}
            </div>

            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="input pl-9 pr-10"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isRegister ? 'At least 8 characters with a digit' : '••••••••'}
                  required
                  minLength={isRegister ? 8 : 1}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-faint transition hover:text-[color:var(--text)]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
              </div>
              {fieldErrors.password && <p className="mt-1 text-[0.7rem] text-rose-500">{fieldErrors.password}</p>}
            </div>

            {isRegister && (
              <>
                <div>
                  <label htmlFor="role" className="label">
                    Requested role
                  </label>
                  <select
                    id="role"
                    className="input"
                    value={role}
                    onChange={(event) => setRole(event.target.value as Role)}
                  >
                    <option value="officer">Officer — manage complaints</option>
                    <option value="administrator">Administrator — full access</option>
                  </select>
                  <p className="mt-1 text-[0.68rem] text-faint">
                    Administrator roles require an existing administrator's approval for every account after the first.
                  </p>
                </div>
                <div>
                  <label htmlFor="department" className="label">
                    Department <span className="normal-case text-faint">(optional)</span>
                  </label>
                  <input
                    id="department"
                    className="input"
                    value={department}
                    onChange={(event) => setDepartment(event.target.value)}
                    placeholder="Public Works Department"
                  />
                </div>
              </>
            )}

            <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> {isRegister ? 'Creating account…' : 'Signing in…'}
                </>
              ) : (
                <>
                  {isRegister ? 'Create account' : 'Sign in'} <ArrowRight className="size-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-4 text-center text-[0.78rem] text-muted">
            {isRegister ? 'Already have an account?' : 'Need an account?'}{' '}
            <Link
              to={isRegister ? '/login' : '/register'}
              className="font-semibold text-brand-500 hover:underline dark:text-brand-400"
            >
              {isRegister ? 'Sign in' : 'Register'}
            </Link>
          </p>

          {!isRegister && demo?.enabled && demo.accounts.length > 0 && (
            <div className="mt-6 rounded-xl border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/70 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-faint">
                  Demo accounts
                </p>
                <span className="chip border border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-300">
                  synthetic
                </span>
              </div>
              <div className="mt-2.5 space-y-1.5">
                {demo.accounts.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => fillDemo(account.email, account.password)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] px-2.5 py-2 text-left transition hover:border-brand-500/40',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[0.75rem] font-semibold">{account.name}</p>
                      <p className="truncate text-[0.66rem] text-faint">{account.email}</p>
                    </div>
                    <span className="mono shrink-0 text-[0.65rem] text-brand-500 dark:text-brand-400">use →</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[0.64rem] leading-relaxed text-faint">
                Clicking fills the form; it does not sign you in automatically.
              </p>
            </div>
          )}

          <p className="mt-6 text-center text-[0.68rem] text-faint">
            <Link to="/" className="hover:text-[color:var(--text)]">
              ← Back to the marketing site
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
