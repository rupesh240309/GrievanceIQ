# GrievanceIQ

**From Complaints to Intelligence. From Problems to Prevention.**

An AI-powered grievance root-cause intelligence and repeat-complaint prevention platform for district administrations. Built as a working full-stack application — not a prototype.

> **Synthetic demonstration data.** The seeded dataset is generated, flagged `is_synthetic = true`, and labelled as such throughout the UI. No real citizen data is included anywhere.

---

## 1. What actually works

| Capability | Status | How it is implemented |
|---|---|---|
| JWT authentication + role-based access | ✅ | PBKDF2-SHA256 hashing, signed JWTs, `administrator` / `officer` guards |
| Complaint CRUD + officer notes + full history | ✅ | SQLAlchemy models, immutable `ComplaintHistory` trail, audit log |
| Live dashboard KPIs & charts | ✅ | Pandas aggregation over PostgreSQL, Recharts, animated counters |
| Complaint classification (EN + हिन्दी) | ✅ | Trained TF-IDF (1–2 gram) + category centroid model, softmax confidence |
| Priority suggestion with reasoning | ✅ | Urgency lexicon + category baseline + reopen count + age |
| Extractive summary + keywords | ✅ | Sentence scoring by keyword density & position |
| Repeat detection (TF-IDF + cosine) | ✅ | Cosine similarity matrix, tunable thresholds, nearest-neighbour search |
| Complaint clustering | ✅ | Union-find connected components over the threshold graph |
| Human review of duplicate pairs | ✅ | `SimilarityReview` table — nothing merges without an officer decision |
| Root-cause hypotheses w/ evidence | ✅ | Evidence ledger (volume, reopens, cohesion, spread, trend) → hypothesis library |
| Relationship graph | ✅ | Deterministic radial SVG graph (issue → district/dept → hypothesis → complaints) |
| District analytics + heat grid | ✅ | District × category matrix, hotspots, reopen pressure, per-district drill-down |
| Preventive recommendations | ✅ | Generated from root causes; accept / reject / track, attributed & audited |
| CSV + JSON report export | ✅ | Streaming responses with applied filters |
| Audit logging | ✅ | Every write recorded with actor, entity, IP and detail |
| Dark + light mode | ✅ | Persisted, pre-paint theme application, no flash |
| Responsive layout | ✅ | Collapsible sidebar, mobile drawer, touch-sized controls, responsive charts |
| Reduced-motion support | ✅ | Global `prefers-reduced-motion` override |

### Not implemented (deliberate scope)

- **WebSockets / real-time push** — the console refreshes on demand and on tab focus.
- **Email / SMS notifications** to citizens — no citizen identity is stored by design.
- **True geographical map** (Leaflet/Mapbox) — the district heat grid uses real complaint volume, not shapefile data.
- **Multi-tenant district isolation** — single-district deployment model.
- **LLM-based generative summaries** — the summariser is deterministic and extractive so results are auditable and reproducible.

---

## 2. Architecture

```
frontend/  React 19 · TypeScript · Vite · Tailwind 4 · Motion · Recharts · Lucide
                │  same-origin /api/* calls (no CORS in production)
backend/   FastAPI · Pydantic v2 · SQLAlchemy 2 · PyJWT
                │
                ├── ai/        TF-IDF, cosine similarity, union-find clustering,
                │              centroid classifier, extractive summariser, root-cause engine
                ├── routes/    auth · complaints · analytics · ai · recommendations · reports
                ├── services/  Pandas analytics layer
                └── seed.py    115 synthetic complaints across 5 districts / 6 categories
                │
database   PostgreSQL (Supabase-compatible; SQLite fallback for machines without Postgres)
```

The FastAPI process serves **both** the REST API and the built SPA (`frontend/dist`) — one deployable unit.

### Database schema

| Table | Purpose |
|---|---|
| `users` | Accounts, role, department, hashed password, last login |
| `complaints` | Issue records with district, locality, category, status, priority, reopen count |
| `complaint_history` | Immutable timeline of every action (created, updated, note, reopened) |
| `ai_analysis` | Stored classification results per complaint (category, confidence, summary, keywords, similars) |
| `recommendations` | Preventive actions with evidence, priority, status, owner, review note |
| `similarity_reviews` | Human duplicate/distinct decisions on detected pairs |
| `audit_log` | Actor-attributed record of every write operation |

Indexes: `complaints(district, category)`, `complaints(status, priority)`, plus single-column indexes on district, locality, category, status, `complained_at`.

---

## 3. Installation

### Prerequisites
- Python 3.11+ (tested on 3.13)
- Node.js 20+ (tested on 22)
- PostgreSQL 14+ (tested on 17) — or Supabase

### Backend

```bash
# 1. Database (local Postgres example)
sudo -u postgres psql -c "CREATE ROLE grievance LOGIN PASSWORD 'grievance_dev_pw';"
sudo -u postgres createdb -O grievance grievanceiq

# 2. Environment
cd /home/user/webapp
cp .env.example .env          # then edit DATABASE_URL / JWT_SECRET

# 3. Dependencies
cd backend
python3 -m pip install -r requirements.txt

# 4. Schema + synthetic data (creates tables, 115 complaints, AI analyses, recommendations)
python3 -m seed --reset
```

`--reset` wipes complaints/history/analyses/recommendations/audit rows and reseeds. Omit it for an idempotent top-up.

### Frontend

```bash
cd /home/user/webapp/frontend
npm install
npm run build        # emits frontend/dist, which FastAPI serves automatically
```

### Run

```bash
cd /home/user/webapp/backend
python3 -m uvicorn main:app --host 0.0.0.0 --port 3000
```

Open `http://localhost:3000`.

**Development with hot reload:** `npm run dev` in `frontend/` (port 5173, proxies `/api` → `127.0.0.1:8000`), and run uvicorn on 8000.

### Demo credentials

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@grievanceiq.gov.in` | `Admin@12345` |
| Officer | `officer@grievanceiq.gov.in` | `Officer@12345` |

Also listed in-app on the sign-in page (only while `DEMO_MODE=true`).

---

## 4. Environment configuration

See `.env.example`. Key variables:

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | local Postgres | Full SQLAlchemy URL. Use Supabase's pooler URL in production |
| `SUPABASE_DB_URL` | — | Fallback alias when `DATABASE_URL` is unset |
| `JWT_SECRET` | dev placeholder | **Must be replaced in production** |
| `ACCESS_TOKEN_MINUTES` | 720 | Token lifetime |
| `ALLOW_SELF_REGISTRATION` | true | Set false for closed deployments |
| `CORS_ORIGINS` | localhost:3000/5173 | Comma-separated allowed origins |
| `DEMO_MODE` | true | Exposes demo credentials endpoint |
| `SIMILARITY_THRESHOLD` | 0.42 | Pairs above this count as "similar" |
| `DUPLICATE_THRESHOLD` | 0.62 | Pairs above this are strong duplicate candidates |
| `SEED_ADMIN_*` / `SEED_OFFICER_*` | see file | Seeded account credentials |

---

## 5. API reference

Interactive docs: **`/api/docs`** (Swagger) and `/api/redoc`. Raw schema: `/api/openapi.json`. All routes except auth and `/api/health` require `Authorization: Bearer <token>`.

### Authentication
| Method | Endpoint | Notes |
|---|---|---|
| `POST` | `/api/auth/register` | First account becomes administrator |
| `POST` | `/api/auth/login` | Returns JWT + user |
| `GET` | `/api/auth/me` | Current user |
| `GET` | `/api/auth/demo-accounts` | Only when `DEMO_MODE=true` |

### Complaints
| Method | Endpoint | Notes |
|---|---|---|
| `GET` | `/api/complaints` | `page, page_size, search, district, category, status, department, priority, date_from, date_to, sort` |
| `POST` | `/api/complaints` | Auto-runs AI classification on create |
| `GET` | `/api/complaints/{id}` | Includes history + latest analysis |
| `PUT` | `/api/complaints/{id}` | Partial update; reopening increments `reopen_count` |
| `DELETE` | `/api/complaints/{id}` | Officers: own + unresolved only. Admins: any |
| `POST` | `/api/complaints/{id}/notes` | Adds an officer note to the history |
| `GET` | `/api/complaints/{id}/history` | Timeline |
| `GET` | `/api/complaints/meta/options` | Filter option lists |

### Analytics
`GET /api/analytics/overview` · `/districts` · `/departments` · `/categories` · `/status` · `/trends` · `/reopened` · `/priority` · `/recurring-locations` · `/heatmap` · `/patterns` · `/district/{name}`

`overview` and `trends` accept `date_from`, `date_to`, `district`, `category`, `department`.

### AI
| Method | Endpoint | Notes |
|---|---|---|
| `POST` | `/api/ai/analyze` | `{text, title?, district?, complaint_id?}` → category, confidence, priority, summary, keywords, similars |
| `POST` | `/api/ai/similarity` | Corpus scan, or `{text_a, text_b}` for a direct comparison |
| `GET` | `/api/ai/similarity` | Corpus scan with `district`, `limit` |
| `POST` | `/api/ai/similarity/review` | Record a human duplicate/distinct decision |
| `GET` | `/api/ai/root-causes` | `district`, `category`, `limit`, `min_support` |
| `GET` | `/api/ai/root-cause/{issue_key}` | Single issue dossier |
| `GET` | `/api/ai/engine` | Model transparency (features, thresholds, method) |

### Recommendations & reports
| Method | Endpoint | Notes |
|---|---|---|
| `GET` | `/api/recommendations` | `status`, `district`, `ensure` |
| `POST` | `/api/recommendations/generate` | Recompute from live evidence |
| `POST` | `/api/recommendations` | Manual creation for a complaint |
| `PATCH` | `/api/recommendations/{id}` | `{status, review_note}` |
| `GET` | `/api/recommendations/stats` | Board counters |
| `GET` | `/api/reports/export` | `fmt=csv\|json`, plus filters |
| `GET` | `/api/audit` | Administrator only |
| `GET` | `/api/users` | Administrator only |
| `GET` | `/api/health` | Public health + DB status |

---

## 6. AI / ML methodology

**Classification.** A `TfidfVectorizer` (word, n-gram 1–2, sublinear TF) is fitted on a curated bilingual corpus of 84 hand-written exemplars across the six civic categories (`ai/corpus.py`). Each category gets a centroid vector; an incoming complaint is vectorised, cosine-scored against all six centroids, and passed through a temperature-scaled softmax to produce a probability distribution. **Measured: 12/12 correct on held-out English and Hindi probes** (6 categories each).

**Priority.** Coarse score from an urgency lexicon (accidents, contamination, oxygen, children, dengue…) plus category baseline, reopen count and complaint age. The UI displays the exact reasons behind each score.

**Summarisation.** Deterministic extractive selection: sentences are scored by keyword density and position, then the top two are joined. Same input → same output, always.

**Repeat detection.** Full TF-IDF matrix over all complaints → cosine similarity → pairs above `SIMILARITY_THRESHOLD` → union-find over the threshold graph → connected components become recurring clusters with centroid keywords.

**Root-cause.** Complaints are grouped by district × category × locality. An evidence ledger is computed (volume, reopened share, max cluster cohesion, locality spread, average resolution days, 30-day trend). Hypothesis templates are selected **only when their trigger conditions are actually met by the data**, and each carries its own investigation instruction and a confidence derived from the evidence. Correlations are explicitly labelled hypotheses — never confirmed causes — in both the API and the UI.

---

## 7. Test results

End-to-end suite executed against the running stack (`32 passed, 0 failed`):

```
PASS  login admin                          PASS  analytics/departments
PASS  reject bad password                  PASS  analytics/categories
PASS  reject unauthenticated               PASS  analytics/status
PASS  create complaint GIQ-E5KVFDF         PASS  analytics/trends
PASS  read detail with history             PASS  analytics/reopened
PASS  AI auto-classified on create         PASS  analytics/priority
PASS  status change to Reopened (count=1)  PASS  analytics/heatmap
PASS  add officer note                     PASS  analytics/patterns
PASS  ai analyze (Electricity)             PASS  analytics/district/Bhopal
PASS  similarity pairs (1 pair / 1 cluster) PASS  export csv
PASS  similarity review recorded           PASS  export json
PASS  root causes (3 issues, hypotheses)   PASS  rejects invalid payload (422)
PASS  recommendations list                 PASS  delete complaint
PASS  recommendation accept                PASS  deleted is gone (404)
PASS  analytics/overview                   PASS  audit log (5 entries)
PASS  analytics/districts                  PASS  audit requires auth (401)
```

Classifier accuracy probe: 12/12 (Water, Electricity, Roads, Sanitation, Healthcare, PDS — English and Hindi).

Browser verification: landing page loads with **zero console errors**; all routes return 200 including SPA deep links (`/app`, `/login`) and `/api/docs`.

---

## 8. Deployment

This stack is **Python + PostgreSQL**, so it cannot run on Cloudflare Pages/Workers. Recommended targets:

### Render / Railway / Fly.io
1. Push this repo.
2. Build: `cd frontend && npm install && npm run build`
3. Start: `cd backend && python3 -m uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Add env vars from `.env.example` with `DATABASE_URL` pointing at Supabase.
5. Run `python3 -m seed` once (or omit — schema auto-creates on startup, but you'll have no demo data).

### Supabase (database)
Create a project → copy the **connection pooler** URI (port 6543) → set as `DATABASE_URL`. Tables auto-create on first boot via SQLAlchemy metadata.

### Docker
```dockerfile
FROM node:22-slim AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=ui /ui/dist ./../frontend/dist
EXPOSE 3000
CMD ["uvicorn","main:app","--host","0.0.0.0","--port","3000"]
```

### Production checklist
- [ ] Set a strong random `JWT_SECRET`
- [ ] Set `DEMO_MODE=false`
- [ ] Set `ALLOW_SELF_REGISTRATION=false` after creating accounts
- [ ] Restrict `CORS_ORIGINS` to your domain
- [ ] Use Supabase SSL connection (`?sslmode=require`)
- [ ] Change both seeded demo passwords

---

## 9. Project structure

```
webapp/
├── backend/
│   ├── main.py                  FastAPI app, SPA hosting, error envelope
│   ├── config.py                env-driven settings
│   ├── database.py              engine / session / Base
│   ├── models.py                users, complaints, history, AI, recommendations, reviews, audit
│   ├── schemas.py               Pydantic v2 validation models
│   ├── security.py              PBKDF2 hashing + JWT
│   ├── deps.py                  auth guards, audit helper
│   ├── seed.py                  115 synthetic complaints + analyses + recommendations
│   ├── requirements.txt
│   ├── ai/
│   │   ├── text.py              normalisation, stop-words, keywords, summariser
│   │   ├── corpus.py            bilingual training corpus, departments, urgency lexicon
│   │   ├── classifier.py        TF-IDF centroid classifier + priority model
│   │   ├── similarity.py        cosine engine, union-find clustering
│   │   └── rootcause.py         evidence ledger, hypotheses, recommendations
│   ├── routes/
│   │   ├── auth.py  complaints.py  analytics_routes.py
│   │   ├── ai_routes.py  recommendations.py  reports.py
│   └── services/analytics.py    Pandas aggregation layer
├── frontend/
│   ├── src/
│   │   ├── pages/               Landing, Login, Dashboard, Complaints, ComplaintDetail,
│   │   │                        Intelligence, Duplicates, RootCauses, Districts,
│   │   │                        Recommendations, Reports, NotFound
│   │   ├── components/          ui/ · layout/ · charts/ · ComplaintForm · RootCauseGraph
│   │   ├── context/             Theme, Toast, Auth providers
│   │   ├── lib/                 typed api client, utils, hooks
│   │   ├── App.tsx  main.tsx  index.css
│   ├── index.html  vite.config.ts  tsconfig.json  package.json
├── .env.example
└── README.md
```

---

## 10. User guide

1. **Sign in** with a demo account (or register — the first account becomes administrator).
2. **Overview** shows six live KPIs; use *Filters* to scope by date range, district and category. Every KPI card is clickable and drills into filtered data.
3. **Complaints** → search, filter, sort, paginate. *New complaint* opens a validated form; the AI classifies it on save. Row actions open, edit or delete (with the role check enforced server-side).
4. **Complaint detail** → change status via the workflow chips (reopening increments the counter automatically), add officer notes, re-run the AI analysis, and read the full history timeline.
5. **AI Intelligence** → paste any complaint, or pick a sample (including one in Hindi). Watch the scan animation, then inspect the classification, the full score distribution, the priority reasoning and the repeat matches.
6. **Repeat Detection** → review similar pairs ranked by cosine similarity. Mark a pair *Duplicate* or *Distinct*; the decision is stored and attributed to you. Use the text comparison box for ad-hoc checks.
7. **Root-Cause Lab** → open any issue to see its evidence ledger, every hypothesis with an investigation instruction, the relationship graph and the supporting complaint records. *Propose preventive action* pushes it to the board.
8. **District Analytics** → click a district tile, read the heat grid, hotspots and reopen pressure.
9. **Preventive Actions** → accept, track, complete or reject recommendations, with an optional review note.
10. **Reports** → export CSV/JSON; administrators also see the user directory and the full audit trail.

---

## 11. Security notes

- Passwords: PBKDF2-HMAC-SHA256, 260 000 iterations, per-user random salt, constant-time comparison.
- Tokens: signed JWTs with issuer claim and expiry; validated on every protected route.
- Authorization: `require_admin` guard on user/audit routes; delete rules enforced in the route, not the UI.
- Validation: Pydantic on every request body, including enum whitelists for category and district.
- Injection: all queries go through SQLAlchemy's parameter binding.
- Privacy: no citizen names, phone numbers or addresses are stored — only issue, district, locality and status. The seeded data is entirely synthetic.
- Audit: every create/update/delete/analysis/review writes an attributed `audit_log` row.
- Secrets: environment variables only; `.env` is git-ignored; no key appears in frontend code.
