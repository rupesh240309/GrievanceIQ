import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  BrainCircuit,
  CheckCircle2,
  Cpu,
  FileSearch,
  Gauge,
  Languages,
  Layers,
  ScanLine,
  Sparkles,
  Tag,
  Wand2,
} from 'lucide-react'
import { api, type Analysis } from '@/lib/api'
import { useApi } from '@/lib/hooks'
import { useApiErrorToast } from '@/context/ToastContext'
import { PageHeader } from '@/components/layout/Shell'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeading } from '@/components/ui/Card'
import { SimilarityBars } from '@/components/charts/Charts'
import { cn } from '@/lib/utils'

const SAMPLES = [
  {
    label: 'Water contamination',
    title: 'Muddy water from taps after pipeline repair',
    text: 'Since the pipeline repair work last Tuesday the water coming from our taps in the colony is muddy and has a foul smell. Three children in the lane have had vomiting and loose motion and we suspect the drinking water line is mixing with the drainage line. The overhead tank has not been cleaned for two years.',
  },
  {
    label: 'Sanitation / dengue',
    title: 'Stagnant water near school breeding mosquitoes',
    text: 'Rain water has been standing near the school boundary wall for almost two weeks. It has turned green with algae and mosquitoes are breeding heavily. Two dengue cases have already been reported in the neighbourhood and fogging has not been done this season.',
  },
  {
    label: 'Ration / PDS',
    title: 'Dealer giving less than card entitlement',
    text: 'The fair price shop dealer in our ward is giving less than the entitled quota of wheat and rice. He refuses to weigh the grain and says the stock is short. The biometric machine is switched off and he opens the shop only two days a month. Many families in the lane received only half of the card entitlement.',
  },
  {
    label: 'हिन्दी शिकायत',
    title: 'ट्रांसफार्मर जल गया, इलाके में अंधेरा',
    text: 'हमारी गली का बिजली ट्रांसफार्मर शनिवार रात जल गया और तब से पूरे मोहल्ले में बिजली नहीं है। दो सौ घर प्रभावित हैं और बिजली विभाग ने कोई समय नहीं बताया। रात में बच्चे पढ़ाई नहीं कर पा रहे और फ्रिज का खाना खराब हो रहा है।',
  },
]

export default function Intelligence() {
  const showError = useApiErrorToast()
  const engine = useApi(() => api.engine(), [])

  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [district, setDistrict] = useState('')
  const [result, setResult] = useState<Analysis | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [elapsed, setElapsed] = useState<number | null>(null)

  async function analyse() {
    if (text.trim().length < 10) return
    setAnalyzing(true)
    setResult(null)
    const started = performance.now()
    try {
      const analysis = await api.analyze({ text: text.trim(), title: title.trim() || undefined, district: district || undefined })
      setResult(analysis)
      setElapsed(Math.round(performance.now() - started))
    } catch (err) {
      showError(err, 'Analysis failed')
    } finally {
      setAnalyzing(false)
    }
  }

  const similar = result?.similar_complaints ?? result?.similar ?? []
  const scores = Object.entries(result?.category_scores ?? {}).sort((a, b) => b[1] - a[1])

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Complaint intelligence"
        title="Read a complaint the way the model reads it"
        description="Paste any grievance in English or Hindi. The classifier assigns a category, proposes an owner department, scores priority and searches for repeat complaints in the same district — all computed locally."
        icon={<BrainCircuit className="size-[1.1rem]" />}
        actions={
          engine.data && (
            <span className="chip border border-violet-500/25 bg-violet-500/10 text-violet-600 dark:text-violet-300">
              <Cpu className="size-3" /> {engine.data.classifier?.training_examples ?? 0} training examples ·{' '}
              {engine.data.classifier?.features ?? 0} features
            </span>
          )
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
        {/* --------------------------------------------------- input side */}
        <Card padding="lg" className="h-fit">
          <SectionHeading title="Complaint text" eyebrow="Input" description="Minimum 10 characters. English and हिन्दी are both supported by the same model." />

          <div className="mt-4 flex flex-wrap gap-1.5">
            {SAMPLES.map((sample) => (
              <button
                key={sample.label}
                onClick={() => {
                  setTitle(sample.title)
                  setText(sample.text)
                  setResult(null)
                }}
                className="chip border border-[color:var(--border-strong)] text-muted transition hover:border-brand-500/40 hover:text-[color:var(--text)]"
              >
                <Wand2 className="size-2.5" /> {sample.label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="label" htmlFor="ai-title">Title (optional)</label>
              <input id="ai-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short headline of the grievance" maxLength={240} />
            </div>
            <div>
              <label className="label" htmlFor="ai-text">Complaint description</label>
              <textarea
                id="ai-text"
                className="input min-h-[10rem] text-[0.85rem]"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Describe the issue in detail — what is happening, where, for how long and who is affected…"
                maxLength={6000}
              />
              <div className="mt-1 flex justify-between text-[0.68rem] text-faint">
                <span>Bilingual input accepted</span>
                <span>{text.length}/6000</span>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="ai-district">Compare against district (optional)</label>
              <select id="ai-district" className="input" value={district} onChange={(e) => setDistrict(e.target.value)}>
                <option value="">All districts</option>
                {['Bhopal', 'Indore', 'Jabalpur', 'Chhindwara', 'Seoni'].map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>

            <Button
              className="w-full"
              onClick={analyse}
              loading={analyzing}
              disabled={text.trim().length < 10}
              icon={<Sparkles className="size-4" />}
            >
              {analyzing ? 'Analysing complaint…' : 'Run AI analysis'}
            </Button>
          </div>

          <div className="mt-5 space-y-2 border-t border-[color:var(--border)] pt-4">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">Engine transparency</p>
            <div className="grid grid-cols-2 gap-2 text-[0.7rem]">
              {[
                ['Vectoriser', 'TF-IDF 1–2 grams'],
                ['Classifier', 'Centroid + softmax'],
                ['Similarity', 'Cosine over TF-IDF'],
                ['Threshold', engine.data ? String(engine.data.similarity?.similar_threshold) : '0.42'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-md border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/60 px-2 py-1.5">
                  <p className="text-[0.6rem] uppercase tracking-wide text-faint">{label}</p>
                  <p className="mono mt-0.5 text-[0.68rem]">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* -------------------------------------------------- result side */}
        <div className="space-y-4">
          <AnimatePresence mode="wait">
            {analyzing && (
              <motion.div key="scanning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Card padding="lg" className="relative overflow-hidden">
                  <div className="pointer-events-none absolute inset-0">
                    <div className="scanline absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-brand-500/20 to-transparent" />
                  </div>
                  <div className="relative flex flex-col items-center py-12 text-center">
                    <span className="relative grid size-14 place-items-center rounded-2xl border border-brand-500/30 bg-brand-500/10">
                      <span className="pulse-ring absolute inset-0 rounded-2xl border border-brand-500/40" />
                      <ScanLine className="size-6 text-brand-500" />
                    </span>
                    <p className="mt-4 text-sm font-semibold">Analysing complaint</p>
                    <div className="mt-3 w-full max-w-xs space-y-2">
                      {['Normalising text', 'Building TF-IDF vector', 'Scoring category centroids', 'Searching similar complaints'].map(
                        (step, index) => (
                          <motion.div
                            key={step}
                            initial={{ opacity: 0.35 }}
                            animate={{ opacity: [0.35, 1, 0.35] }}
                            transition={{ duration: 1.4, delay: index * 0.3, repeat: Infinity }}
                            className="flex items-center gap-2 text-[0.72rem] text-muted"
                          >
                            <span className="size-1.5 rounded-full bg-brand-500" />
                            {step}
                          </motion.div>
                        ),
                      )}
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}

            {!analyzing && !result && (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card padding="lg" className="flex flex-col items-center justify-center py-16 text-center">
                  <FileSearch className="size-6 text-faint" />
                  <p className="mt-3 text-sm font-semibold">No analysis yet</p>
                  <p className="mt-1 max-w-xs text-[0.78rem] leading-relaxed text-muted">
                    Paste a complaint or pick a sample, then run the engine. Results appear here with the reasoning
                    behind every score.
                  </p>
                </Card>
              </motion.div>
            )}

            {!analyzing && result && (
              <motion.div
                key="result"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="space-y-4"
              >
                <Card padding="lg" accent="#8b5cf6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <SectionHeading title="Classification result" eyebrow={result.engine} />
                    {elapsed !== null && (
                      <span className="mono chip border border-[color:var(--border-strong)] text-muted">
                        <Gauge className="size-2.5" /> {elapsed} ms
                      </span>
                    )}
                  </div>

                  <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                    <motion.div
                      initial={{ scale: 0.96, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.05 }}
                      className="rounded-lg border border-brand-500/25 bg-brand-500/8 p-3"
                    >
                      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-faint">Category</p>
                      <p className="mt-1 text-[0.9rem] font-semibold leading-tight">{result.predicted_category}</p>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-[color:var(--surface-sunken)]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${result.category_confidence * 100}%` }}
                          transition={{ delay: 0.2, duration: 0.8, ease: 'easeOut' }}
                          className="h-full rounded-full bg-gradient-to-r from-brand-500 to-violet-500"
                        />
                      </div>
                      <p className="mt-1 text-[0.64rem] text-muted">{(result.category_confidence * 100).toFixed(1)}% confidence</p>
                    </motion.div>

                    <motion.div
                      initial={{ scale: 0.96, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.12 }}
                      className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/60 p-3"
                    >
                      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-faint">Priority</p>
                      <p className="mt-1 text-[0.9rem] font-semibold leading-tight">{result.suggested_priority}</p>
                      <p className="mt-2 text-[0.64rem] text-muted">urgency score {result.priority_score}</p>
                    </motion.div>

                    <motion.div
                      initial={{ scale: 0.96, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.19 }}
                      className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/60 p-3"
                    >
                      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-faint">Suggested department</p>
                      <p className="mt-1 text-[0.78rem] font-semibold leading-tight">{result.suggested_department}</p>
                      {result.language_detected && (
                        <p className="mt-2 flex items-center gap-1 text-[0.64rem] text-muted">
                          <Languages className="size-2.5" /> {result.language_detected === 'hi' ? 'Hindi detected' : 'English detected'}
                        </p>
                      )}
                    </motion.div>
                  </div>

                  <div className="mt-4">
                    <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">Summary</p>
                    <p className="mt-1 text-[0.82rem] leading-relaxed text-muted">{result.summary}</p>
                  </div>

                  <div className="mt-4">
                    <p className="flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">
                      <Tag className="size-2.5" /> Keywords
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {result.keywords.map((keyword, index) => (
                        <motion.span
                          key={keyword}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.25 + index * 0.03 }}
                          className="chip border border-brand-500/20 bg-brand-500/8 text-brand-600 dark:text-brand-300"
                        >
                          {keyword}
                        </motion.span>
                      ))}
                    </div>
                  </div>

                  {result.priority_reasons && result.priority_reasons.length > 0 && (
                    <div className="mt-4 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/50 p-3">
                      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-faint">Why this priority</p>
                      <ul className="mt-1.5 space-y-1">
                        {result.priority_reasons.map((reason) => (
                          <li key={reason} className="flex gap-2 text-[0.74rem] text-muted">
                            <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-emerald-500" />
                            {reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>

                {/* category score distribution */}
                {scores.length > 0 && (
                  <Card padding="lg">
                    <SectionHeading title="Category score distribution" eyebrow="Softmax over cosine similarity" />
                    <div className="mt-3 space-y-2">
                      {scores.map(([category, score], index) => {
                        const isTop = index === 0
                        return (
                          <div key={category}>
                            <div className="flex items-center justify-between text-[0.72rem]">
                              <span className={cn(isTop && 'font-semibold')}>{category}</span>
                              <span className={cn('mono', isTop ? 'text-brand-500 dark:text-brand-400' : 'text-faint')}>
                                {(score * 100).toFixed(1)}%
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[color:var(--surface-sunken)]">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${score * 100}%` }}
                                transition={{ delay: 0.1 + index * 0.06, duration: 0.7, ease: 'easeOut' }}
                                className={cn('h-full rounded-full', isTop ? 'bg-gradient-to-r from-brand-500 to-violet-500' : 'bg-[color:var(--border-strong)]')}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </Card>
                )}

                {/* similar complaints */}
                <Card padding="lg">
                  <SectionHeading
                    title="Repeat complaint matches"
                    eyebrow={`${similar.length} above threshold`}
                    description="Cosine similarity against the stored corpus. Nothing is merged automatically."
                  />
                  {similar.length === 0 ? (
                    <p className="mt-4 rounded-lg border border-dashed border-[color:var(--border-strong)] px-3 py-6 text-center text-[0.76rem] text-muted">
                      No complaint in the corpus crossed the similarity threshold. This looks like a new issue —
                      the root-cause lab will pick it up once related records arrive.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {similar.map((item, index) => (
                        <motion.div
                          key={`${item.reference}-${index}`}
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.15 + index * 0.06 }}
                        >
                          <Link
                            to={item.id ? `/app/complaints/${item.id}` : '#'}
                            className="block rounded-lg border border-[color:var(--border)] p-2.5 transition hover:border-cyan-500/40"
                          >
                            <div className="flex items-center gap-2">
                              <span className="mono shrink-0 text-[0.68rem] font-medium text-brand-600 dark:text-brand-400">
                                {item.reference}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-[0.76rem]">{item.title}</span>
                              <span className="mono shrink-0 text-[0.72rem] font-semibold text-cyan-500">
                                {(item.similarity * 100).toFixed(0)}%
                              </span>
                            </div>
                            <p className="mt-0.5 text-[0.66rem] text-faint">
                              {item.district} · {item.category} · {item.status}
                            </p>
                            <div className="mt-1.5">
                              <SimilarityBars value={item.similarity} threshold={0.42} duplicateThreshold={0.62} />
                            </div>
                          </Link>
                        </motion.div>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex gap-2">
                    <Link to="/app/duplicates" className="btn btn-ghost btn-sm">
                      <Layers className="size-3.5" /> Open repeat detection
                    </Link>
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
