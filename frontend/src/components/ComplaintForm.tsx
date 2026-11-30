import { useState } from 'react'
import { AlertCircle, Loader2, Sparkles } from 'lucide-react'
import { api, ApiError, type Complaint, type MetaOptions } from '@/lib/api'
import { Button } from '@/components/ui/Button'

interface ComplaintFormProps {
  meta?: MetaOptions | null
  initial?: Complaint | null
  onCancel: () => void
  onSaved: (complaint: Complaint) => void
  submitLabel?: string
}

const FALLBACK = {
  districts: ['Bhopal', 'Indore', 'Jabalpur', 'Chhindwara', 'Seoni'],
  categories: ['Water Supply', 'Electricity', 'Roads', 'Sanitation', 'Healthcare', 'Public Distribution'],
  statuses: ['Open', 'Under Review', 'In Progress', 'Resolved', 'Reopened'],
  priorities: ['Low', 'Medium', 'High', 'Critical'],
}

export function ComplaintForm({ meta, initial, onCancel, onSaved, submitLabel }: ComplaintFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [category, setCategory] = useState(initial?.category ?? 'Water Supply')
  const [district, setDistrict] = useState(initial?.district ?? 'Bhopal')
  const [locality, setLocality] = useState(initial?.locality ?? '')
  const [language, setLanguage] = useState<'en' | 'hi'>((initial?.language as 'en' | 'hi') ?? 'en')
  const [priority, setPriority] = useState(initial?.priority ?? 'Medium')
  const [status, setStatus] = useState(initial?.status ?? 'Open')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const districts = meta?.districts?.length ? meta.districts : FALLBACK.districts
  const categories = meta?.categories?.length ? meta.categories : FALLBACK.categories
  const statuses = meta?.statuses?.length ? meta.statuses : FALLBACK.statuses
  const priorities = meta?.priorities?.length ? meta.priorities : FALLBACK.priorities
  const localitiesForDistrict = (meta?.localities ?? []).slice(0, 40)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setFieldErrors({})
    const payload = {
      title: title.trim(),
      description: description.trim(),
      language,
      category,
      district,
      locality: locality.trim() || null,
      priority,
      status,
    }
    try {
      const complaint = initial
        ? await api.updateComplaint(initial.id, payload)
        : await api.createComplaint(payload)
      onSaved(complaint as Complaint)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        if (err.errors?.length) {
          const map: Record<string, string> = {}
          for (const item of err.errors) map[item.field] = item.message
          setFieldErrors(map)
        }
      } else {
        setError('Unexpected error while saving.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-[0.78rem] text-rose-600 dark:text-rose-300" role="alert">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="label" htmlFor="c-title">Complaint title</label>
        <input
          id="c-title"
          className="input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="e.g. No water supply in Karond colony for five days"
          required
          minLength={5}
          maxLength={240}
        />
        {fieldErrors.title && <p className="mt-1 text-[0.7rem] text-rose-500">{fieldErrors.title}</p>}
      </div>

      <div>
        <label className="label" htmlFor="c-description">Full description</label>
        <textarea
          id="c-description"
          className="input min-h-[7rem]"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Describe the issue, how long it has persisted and who is affected. English or हिन्दी both work — the classifier is bilingual."
          required
          minLength={15}
          maxLength={6000}
        />
        <div className="mt-1 flex items-center justify-between text-[0.68rem]">
          {fieldErrors.description ? (
            <span className="text-rose-500">{fieldErrors.description}</span>
          ) : (
            <span className="text-faint">Minimum 15 characters</span>
          )}
          <span className="text-faint">{description.length}/6000</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="c-category">Category</label>
          <select id="c-category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="c-district">District</label>
          <select id="c-district" className="input" value={district} onChange={(e) => setDistrict(e.target.value)}>
            {districts.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="c-locality">Locality / ward</label>
          <input
            id="c-locality"
            className="input"
            value={locality ?? ''}
            onChange={(event) => setLocality(event.target.value)}
            placeholder="Karond"
            list="locality-options"
          />
          <datalist id="locality-options">
            {localitiesForDistrict.map((item) => <option key={item} value={item} />)}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="c-language">Language</label>
          <select id="c-language" className="input" value={language} onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}>
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="c-priority">Priority</label>
          <select id="c-priority" className="input" value={priority} onChange={(e) => setPriority(e.target.value)}>
            {priorities.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        {initial && (
          <div>
            <label className="label" htmlFor="c-status">Status</label>
            <select id="c-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-sunken)]/60 px-3 py-2.5">
        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-brand-500" />
        <p className="text-[0.7rem] leading-relaxed text-muted">
          After saving, the AI engine classifies the complaint, suggests a department and priority, and searches for
          repeat complaints in the same district.
        </p>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={saving} icon={!saving ? <Loader2 className="hidden" /> : undefined}>
          {submitLabel ?? (initial ? 'Save changes' : 'Register complaint')}
        </Button>
      </div>
    </form>
  )
}
