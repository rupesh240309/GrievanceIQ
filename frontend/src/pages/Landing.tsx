import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Copy,
  Database,
  GitBranch,
  Layers,
  Lightbulb,
  Lock,
  MapPinned,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react'
import { Logo } from '@/components/layout/Shell'
import { useTheme } from '@/context/ThemeContext'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { useApi } from '@/lib/hooks'
import { api } from '@/lib/api'

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0 },
}

export default function Landing() {
  const { theme, toggle } = useTheme()
  const health = useApi(() => api.health().catch(() => null), [])

  const stats = {
    complaints: health.data?.complaints ?? null,
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[color:var(--surface)]">
      {/* ambient background */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[46rem] overflow-hidden">
        <div className="aurora" />
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_50%_0%,black,transparent_72%)] opacity-70" />
      </div>

      {/* ------------------------------------------------------------ nav */}
      <header className="sticky top-0 z-50 border-b border-[color:var(--border)] bg-[color:var(--surface-glass)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Link to="/">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-[0.82rem] font-medium text-muted md:flex">
            <a href="#platform" className="transition hover:text-[color:var(--text)]">
              Platform
            </a>
            <a href="#how" className="transition hover:text-[color:var(--text)]">
              How it works
            </a>
            <a href="#ai" className="transition hover:text-[color:var(--text)]">
              AI engine
            </a>
            <a href="#impact" className="transition hover:text-[color:var(--text)]">
              Impact
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-[color:var(--surface-sunken)] hover:text-[color:var(--text)]"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
            </button>
            <Link to="/login" className="btn btn-ghost btn-sm">
              Sign in
            </Link>
            <Link to="/register" className="btn btn-primary btn-sm hidden sm:inline-flex">
              Book a demo
            </Link>
          </div>
        </div>
      </header>

      {/* ----------------------------------------------------------- hero */}
      <section className="relative mx-auto max-w-7xl px-5 pt-16 pb-10 sm:pt-24">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
          className="mx-auto max-w-3xl text-center"
        >
          <motion.div variants={fadeUp} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/25 bg-brand-500/8 px-3 py-1 text-[0.7rem] font-semibold tracking-wide text-brand-600 dark:text-brand-300">
              <Sparkles className="size-3.5" />
              AI-powered grievance root-cause intelligence
            </span>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 text-balance text-[2.35rem] font-semibold leading-[1.06] tracking-[-0.03em] sm:text-[3.4rem] lg:text-[3.9rem]"
          >
            Turn Public Complaints Into{' '}
            <span className="text-gradient">Actionable Intelligence.</span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto mt-5 max-w-2xl text-pretty text-[0.95rem] leading-relaxed text-muted sm:text-base"
          >
            Discover recurring problems, understand possible root causes and prevent future grievances with
            AI-powered intelligence — built for district administrations that are done reading the same complaint
            twice.
          </motion.p>

          <motion.div
            variants={fadeUp}
            transition={{ duration: 0.6 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <Link to="/app" className="btn btn-primary">
              Explore Platform <ArrowRight className="size-4" />
            </Link>
            <Link to="/login" className="btn btn-ghost">
              View Demo
            </Link>
          </motion.div>

          <motion.p
            variants={fadeUp}
            transition={{ duration: 0.6 }}
            className="mt-4 text-[0.72rem] text-faint"
          >
            {stats.complaints !== null
              ? `${stats.complaints} synthetic complaints loaded · 5 districts · 6 categories · live API`
              : 'Connecting to the intelligence API…'}
          </motion.p>
        </motion.div>

        {/* floating dashboard preview */}
        <motion.div
          initial={{ opacity: 0, y: 44, rotateX: 8 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 0.95, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative mx-auto mt-14 max-w-5xl [perspective:1400px]"
        >
          <DashboardPreview />
          <FloatingCards />
        </motion.div>
      </section>

      {/* ------------------------------------------------------- platform */}
      <section id="platform" className="mx-auto max-w-7xl px-5 py-20">
        <SectionIntro
          eyebrow="The gap we close"
          title="Reactive grievance handling wastes the signal inside the data."
          body="Most systems count complaints and close tickets. GrievanceIQ reads them — grouping repeats, surfacing the location and asset that keeps failing, and turning that pattern into a preventive action an officer can actually own."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Copy,
              title: 'Repeat detection',
              body: 'TF-IDF vectors and cosine similarity group near-identical complaints across wards so a pattern is never counted as ten unrelated tickets.',
              accent: '#22d3ee',
            },
            {
              icon: GitBranch,
              title: 'Root-cause hypotheses',
              body: 'Evidence is aggregated — frequency, reopen rate, locality concentration, time trend — and mapped to labelled hypotheses with an explicit evidence strength.',
              accent: '#8b5cf6',
            },
            {
              icon: Lightbulb,
              title: 'Preventive action',
              body: 'Every recurring issue produces a recommendation with an owner department, investigation priority and a measurable expected outcome.',
              accent: '#34d399',
            },
          ].map((item) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.55 }}
              className="card card-hover p-6"
            >
              <span
                className="grid size-10 place-items-center rounded-xl border"
                style={{ color: item.accent, borderColor: `${item.accent}33`, background: `${item.accent}14` }}
              >
                <item.icon className="size-[1.1rem]" />
              </span>
              <h3 className="mt-4 text-[0.95rem] font-semibold">{item.title}</h3>
              <p className="mt-1.5 text-[0.82rem] leading-relaxed text-muted">{item.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- how it works */}
      <section id="how" className="relative border-y border-[color:var(--border)] bg-[color:var(--surface-sunken)]/45 py-20">
        <div className="mx-auto max-w-7xl px-5">
          <SectionIntro
            eyebrow="How it works"
            title="A closed loop from public complaint to prevention."
            body="Four stages, all connected to the same live database — no decorative pipelines."
          />
          <div className="mt-10 grid gap-3 lg:grid-cols-4">
            {[
              {
                step: '01',
                icon: Layers,
                title: 'Ingest',
                body: 'Complaints are logged with district, locality, category and status. Every change is written to an immutable history trail.',
              },
              {
                step: '02',
                icon: BrainCircuit,
                title: 'Analyse',
                body: 'A trained TF-IDF classifier proposes category, department and priority; an extractive summariser and keyword model describe the issue.',
              },
              {
                step: '03',
                icon: Copy,
                title: 'Cluster',
                body: 'Cosine similarity across the corpus finds repeat pairs, then union-find clusters them into recurring issue groups.',
              },
              {
                step: '04',
                icon: Workflow,
                title: 'Prevent',
                body: 'Evidence-backed recommendations reach the board; officers accept, reject or track them with a full audit record.',
              },
            ].map((item, index) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.5, delay: index * 0.07 }}
                className="relative rounded-xl border border-[color:var(--border)] bg-[color:var(--surface-raised)] p-5"
              >
                <span className="mono text-[0.7rem] font-semibold text-brand-500 dark:text-brand-400">
                  {item.step}
                </span>
                <item.icon className="mt-3 size-4 text-muted" />
                <h3 className="mt-2 text-[0.9rem] font-semibold">{item.title}</h3>
                <p className="mt-1 text-[0.78rem] leading-relaxed text-muted">{item.body}</p>
                {index < 3 && (
                  <span className="absolute -right-2 top-1/2 hidden -translate-y-1/2 text-faint lg:block">
                    <ArrowRight className="size-4" />
                  </span>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- AI */}
      <section id="ai" className="mx-auto max-w-7xl px-5 py-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <SectionIntro
              eyebrow="AI technology"
              title="Real machine learning, on your own data."
              body="No paid model endpoints, no fabricated predictions. Every score shown in the product is computed from the complaint text stored in PostgreSQL."
            />
            <ul className="mt-7 space-y-3">
              {[
                ['TF-IDF vectorisation', 'Unigram + bigram features over English and Hindi text with domain vocabulary preservation.'],
                ['Cosine similarity', 'Repeat pairs ranked against tunable similar/duplicate thresholds, always human-reviewed.'],
                ['Union-find clustering', 'Connected components over thresholded pairs turn a table of scores into recurring issue groups.'],
                ['Supervised classifier', 'Centroid model trained on a curated bilingual exemplar corpus, with softmax confidence.'],
                ['Extractive summarisation', 'Sentence scoring by keyword density and position — deterministic and auditable.'],
              ].map(([title, body]) => (
                <li key={title} className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                  <div>
                    <p className="text-[0.85rem] font-semibold">{title}</p>
                    <p className="text-[0.78rem] leading-relaxed text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative">
            <div className="card overflow-hidden p-6">
              <div className="flex items-center justify-between">
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-faint">
                  Analysis pipeline
                </p>
                <span className="chip border border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-300">
                  tfidf-centroid-v1
                </span>
              </div>
              <div className="mt-5 space-y-3">
                {[
                  ['Raw complaint text', 100, '#6366f1'],
                  ['Tokenise · stop-words · domain terms', 88, '#818cf8'],
                  ['TF-IDF vector (1–2 grams)', 76, '#8b5cf6'],
                  ['Centroid similarity → category', 64, '#a78bfa'],
                  ['Urgency scoring → priority', 52, '#22d3ee'],
                  ['Cosine search → repeat candidates', 40, '#34d399'],
                ].map(([label, width, color], index) => (
                  <motion.div
                    key={label as string}
                    initial={{ opacity: 0, x: -8 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.08, duration: 0.4 }}
                  >
                    <div className="mb-1 flex items-center justify-between text-[0.72rem]">
                      <span className="text-muted">{label}</span>
                      <span className="mono text-faint">{index + 1}/6</span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-[color:var(--surface-sunken)]">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${width}%` }}
                        viewport={{ once: true }}
                        transition={{ delay: index * 0.08 + 0.1, duration: 0.7, ease: 'easeOut' }}
                        className="h-full rounded-full"
                        style={{ background: color as string }}
                      />
                    </div>
                  </motion.div>
                ))}
              </div>
              <div className="mt-6 flex items-start gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/70 p-3">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-500" />
                <p className="text-[0.7rem] leading-relaxed text-muted">
                  Correlations are labelled as hypotheses. The system never presents a statistical link as a confirmed
                  cause, and never merges duplicate records without an officer's decision.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- impact */}
      <section id="impact" className="relative overflow-hidden border-y border-[color:var(--border)] py-20">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-60" />
        <div className="relative mx-auto max-w-7xl px-5">
          <SectionIntro
            eyebrow="Illustrative impact"
            title="What a prevention-first workflow changes."
            body="These are modelled outcomes on the synthetic demonstration dataset — not field-verified results. They show the mechanism, not a claim."
            align="center"
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Repeat complaints grouped', value: 22, suffix: '', hint: 'Distinct recurring issue groups found by clustering' },
              { label: 'Reopen rate surfaced', value: 23.5, suffix: '%', decimals: 1, hint: 'Average reopen share across the corpus' },
              { label: 'Avg. resolution time', value: 18.1, suffix: 'd', decimals: 1, hint: 'From complaint to Resolved in the dataset' },
              { label: 'Districts covered', value: 5, suffix: '', hint: 'Bhopal · Indore · Jabalpur · Chhindwara · Seoni' },
            ].map((item, index) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.06, duration: 0.5 }}
                className="card p-5 text-center"
              >
                <p className="text-[2rem] font-semibold leading-none tracking-tight">
                  <AnimatedNumber value={item.value} decimals={item.decimals ?? 0} suffix={item.suffix} />
                </p>
                <p className="mt-2 text-[0.8rem] font-medium">{item.label}</p>
                <p className="mt-1 text-[0.68rem] leading-relaxed text-faint">{item.hint}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- CTA */}
      <section className="mx-auto max-w-7xl px-5 py-20">
        <div className="relative overflow-hidden rounded-2xl border border-[color:var(--border-strong)] bg-gradient-to-br from-brand-500/12 via-violet-500/10 to-cyan-500/10 p-8 text-center sm:p-12">
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
          <div className="relative">
            <h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              From complaints to intelligence. From problems to prevention.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[0.88rem] leading-relaxed text-muted">
              Explore the working platform with the seeded district dataset — every dashboard, prediction and
              recommendation is computed live.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link to="/app" className="btn btn-primary">
                Open the console <ArrowRight className="size-4" />
              </Link>
              <Link to="/login" className="btn btn-ghost">
                <Lock className="size-4" /> Demo credentials
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- footer */}
      <footer className="border-t border-[color:var(--border)] px-5 py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-3 text-[0.75rem] leading-relaxed text-muted">
              GrievanceIQ is a hackathon demonstration of AI-assisted grievance intelligence. All data is synthetic.
              AI output supports decisions and never replaces an officer's judgement.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 text-[0.75rem] sm:grid-cols-3">
            <div>
              <p className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-faint">Product</p>
              <ul className="space-y-1.5 text-muted">
                <li><a className="hover:text-[color:var(--text)]" href="#platform">Platform</a></li>
                <li><a className="hover:text-[color:var(--text)]" href="#ai">AI engine</a></li>
                <li><Link className="hover:text-[color:var(--text)]" to="/app">Console</Link></li>
              </ul>
            </div>
            <div>
              <p className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-faint">Trust</p>
              <ul className="space-y-1.5 text-muted">
                <li className="flex items-center gap-1.5"><Database className="size-3" /> PostgreSQL</li>
                <li className="flex items-center gap-1.5"><ShieldCheck className="size-3" /> Role-based access</li>
                <li className="flex items-center gap-1.5"><BarChart3 className="size-3" /> Audit logging</li>
              </ul>
            </div>
            <div>
              <p className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-faint">Coverage</p>
              <ul className="space-y-1.5 text-muted">
                <li className="flex items-center gap-1.5"><MapPinned className="size-3" /> 5 districts</li>
                <li className="flex items-center gap-1.5"><Layers className="size-3" /> 6 categories</li>
                <li className="flex items-center gap-1.5"><BrainCircuit className="size-3" /> EN + हिन्दी</li>
              </ul>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-8 max-w-7xl border-t border-[color:var(--border)] pt-5 text-[0.68rem] text-faint">
          © {new Date().getFullYear()} GrievanceIQ · Demonstration build. Synthetic data only.
        </div>
      </footer>
    </div>
  )
}

function SectionIntro({
  eyebrow,
  title,
  body,
  align = 'left',
}: {
  eyebrow: string
  title: string
  body: string
  align?: 'left' | 'center'
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-70px' }}
      transition={{ duration: 0.55 }}
      className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}
    >
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.15em] text-brand-500 dark:text-brand-400">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-balance text-[1.6rem] font-semibold leading-tight tracking-[-0.02em] sm:text-[2rem]">
        {title}
      </h2>
      <p className="mt-3 text-[0.86rem] leading-relaxed text-muted">{body}</p>
    </motion.div>
  )
}

/* ---------------------------------------------------------- preview block */
function DashboardPreview() {
  const bars = [64, 82, 47, 91, 58, 73]
  return (
    <div className="relative rounded-2xl border border-[color:var(--border-strong)] bg-[color:var(--surface-raised)] p-3 shadow-[var(--shadow-lift)] sm:p-4">
      <div className="mb-3 flex items-center gap-1.5 px-1">
        <span className="size-2 rounded-full bg-rose-400/70" />
        <span className="size-2 rounded-full bg-amber-400/70" />
        <span className="size-2 rounded-full bg-emerald-400/70" />
        <span className="mono ml-2 text-[0.62rem] text-faint">grievanceiq / overview</span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-[1.1fr_2fr]">
        <div className="space-y-2.5">
          {[
            ['Total complaints', '115', '#22d3ee'],
            ['Repeat rate', '23.5%', '#fb7185'],
            ['Recurring patterns', '22', '#8b5cf6'],
          ].map(([label, value, color]) => (
            <div key={label} className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-2.5">
              <p className="text-[0.56rem] font-semibold uppercase tracking-[0.1em] text-faint">{label}</p>
              <div className="mt-1 flex items-end justify-between">
                <span className="text-[1.15rem] font-semibold leading-none">{value}</span>
                <span className="size-1.5 rounded-full" style={{ background: color }} />
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-faint">Complaints by month</p>
            <span className="mono text-[0.56rem] text-emerald-500">● live</span>
          </div>
          <div className="flex h-24 items-end gap-1.5 sm:h-28">
            {bars.map((height, index) => (
              <motion.div
                key={index}
                initial={{ height: 0 }}
                animate={{ height: `${height}%` }}
                transition={{ delay: 0.5 + index * 0.09, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="flex-1 rounded-t-[3px]"
                style={{
                  background: `linear-gradient(180deg, #6366f1 ${100 - height}%, #8b5cf655 100%)`,
                }}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[0.52rem] text-faint">
            <span>Jun</span>
            <span>Jul</span>
            <span>Aug</span>
            <span>Sep</span>
            <span>Oct</span>
            <span>Nov</span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 hidden gap-2.5 sm:grid sm:grid-cols-2">
        {[
          { title: 'Recurring issue detected', body: 'Water supply · Karond, Bhopal · 6 linked complaints', tone: 'cyan' },
          { title: 'Hypothesis surfaced', body: 'Cosmetic resolution followed by relapse · 34% reopen', tone: 'violet' },
        ].map((item) => (
          <div key={item.title} className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-2.5">
            <div className="flex items-center gap-1.5">
              <Sparkles
                className="size-3"
                style={{ color: item.tone === 'cyan' ? '#22d3ee' : '#a78bfa' }}
              />
              <p className="text-[0.62rem] font-semibold">{item.title}</p>
            </div>
            <p className="mt-0.5 text-[0.58rem] leading-relaxed text-muted">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function FloatingCards() {
  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1, duration: 0.7 }}
        className="glass absolute -left-4 top-24 hidden w-44 rounded-xl p-3 shadow-lg lg:block"
        style={{ animation: 'float 7s ease-in-out infinite' }}
      >
        <p className="text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-faint">Similarity</p>
        <p className="mono mt-1 text-lg font-semibold text-cyan-400">0.91</p>
        <p className="mt-0.5 text-[0.56rem] leading-relaxed text-muted">
          GIQ-10001 ≈ GIQ-10004
          <br />
          Karond · Water Supply
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.2, duration: 0.7 }}
        className="glass absolute -right-3 bottom-16 hidden w-48 rounded-xl p-3 shadow-lg lg:block"
        style={{ animation: 'float 8.5s ease-in-out infinite reverse' }}
      >
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="size-3 text-emerald-500" />
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.1em] text-faint">Evidence strength</p>
        </div>
        <div className="mt-2 space-y-1.5">
          {[
            ['Volume', 78],
            ['Reopens', 64],
            ['Cohesion', 88],
          ].map(([label, value]) => (
            <div key={label as string}>
              <div className="flex justify-between text-[0.52rem] text-muted">
                <span>{label}</span>
                <span>{value}%</span>
              </div>
              <div className="mt-0.5 h-[3px] overflow-hidden rounded-full bg-[color:var(--surface-sunken)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-500 to-cyan-400"
                  style={{ width: `${value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      <style>{`@keyframes float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-9px) } }`}</style>
    </>
  )
}

function MoonIcon() {
  return (
    <svg className="size-[1.05rem]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg className="size-[1.05rem]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  )
}
