# VIDA AI

**Know what you eat. Understand what it does.**

VIDA AI is a full-stack nutrition intelligence platform built with Next.js, TypeScript, MongoDB, Groq, and local multilingual embeddings. It helps users scan packaged foods, understand ingredients and deterministic health scores, discover healthier alternatives, plan meals around real constraints (including **Hostel Mess Mode**), and track daily nutrition with immutable meal snapshots.

---

## Key Features

- **Barcode & Food Search (`/scan`, `/product/[barcode]`, `/compare`)**
  - Camera barcode scanning (`html5-qrcode`) and real-time search across **Open Food Facts** and **IFCT 2017** (Indian Food Composition Tables).
  - Deterministic nutrition scoring paired with Groq-powered structured JSON analysis (validated with Zod), interactive ingredient deep-dive modals, and side-by-side product comparison.
  - **Healthier Alternatives:** Deterministic category and nutritional filtering before AI ranking so recommendations stay grounded in real database products.

- **AI Nutrition Companion with RAG (`/assistant`)**
  - Conversational nutrition assistant grounded in user food logs, goals, and a **MongoDB Vector Search** knowledge base (`nutrition_knowledge`).
  - Local multilingual embeddings (`Xenova/multilingual-e5-small`, 384 dimensions via `@huggingface/transformers`) + LangChain text splitting (`@langchain/textsplitters`), hybrid vector + keyword reranking, and source citations.
  - Automatically falls back to local cosine similarity when running against local MongoDB.

- **Daily Food Journal, Staples & OCR (`/tracker`)**
  - Meal logging with immutable `nutrientSnapshot` records so historical logs never shift when product data updates.
  - AI meal macro estimation with transparent assumptions, nutrition label OCR (`tesseract.js`), one-tap **Usual Foods (Staples)** and **Saved Combos**, water intake, weight tracking, and streak analytics.

- **Goal-Based Meal Planner & Hostel Mess Mode (`/planner`)**
  - Strict separation between **Planned** meals and **Consumed** food journal entries.
  - Upload weekly hostel/PG mess menus (`PDF`, `XLSX`, `CSV`) parsed via `pdf-parse` and `xlsx`, generate target-aware meal plans, regenerate individual meals, and get budget-friendly protein add-on suggestions.

- **Reports & Analytics (`/reports`)**
  - Daily, weekly, and monthly calorie intake vs. goal trends, macronutrient distribution, adherence tracking, and AI-generated insights.

- **Authentication & Profile (`/login`, `/register`, `/profile`)**
  - JWT access tokens + rotating refresh tokens stored in HTTP-only cookies (`jose` + `bcryptjs`), with BMR/TDEE goal calculation and dietary/living preferences.

- **API Testing Workbench (`/api-workbench`)**
  - Built-in interactive API console and response inspector.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling & Animation:** Tailwind CSS, Framer Motion, Lucide Icons
- **Database:** MongoDB & Mongoose (`nutrition_knowledge` collection for RAG vectors)
- **AI & RAG:** Groq SDK (`groq-sdk`), Zod (`zod`), `@huggingface/transformers` (`Xenova/multilingual-e5-small`), `@langchain/textsplitters`
- **Food & Document Parsing:** `@ifct2017/compositions`, Open Food Facts API, `html5-qrcode`, `tesseract.js`, `pdf-parse`, `xlsx`
- **Auth & Security:** `jose` (JWT), `bcryptjs`

---

## Getting Started

### 1. Prerequisites

- Node.js 20+
- MongoDB (local `mongodb://127.0.0.1:27017/vida-food` or MongoDB Atlas)
- A [Groq API key](https://console.groq.com/)

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:

```env
# MongoDB connection string
MONGODB_URI=mongodb://127.0.0.1:27017/vida-food

# JWT secrets (use long random strings in production)
JWT_SECRET=replace-with-a-strong-32-plus-char-access-secret
JWT_REFRESH_SECRET=replace-with-a-strong-32-plus-char-refresh-secret

# Groq API key for structured AI nutrition analysis, alternatives, and insights
GROQ_API_KEY=gsk_your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b

# Optional RAG retrieval timeout in ms (default: 6000)
RAG_TIMEOUT_MS=6000
```

### 4. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Build, Lint & Test

```bash
# Typecheck and production build
npm run build

# Start production server
npm run start

# Lint
npm run lint

# Run all unit tests (scoring, fallback classification/idempotency, RAG ranking/dedup)
node --experimental-strip-types --test src/lib/scoring.test.mjs src/lib/fallback.test.mjs src/lib/rag/rag.test.mjs

# Warm up RAG embeddings & corpus locally (optional)
curl http://localhost:3000/api/health?warmup=1
```

---

## MongoDB Atlas Vector Search Setup (Optional)

When running on local MongoDB, RAG retrieval automatically uses `local_hybrid_fallback`. When deploying with **MongoDB Atlas**, create a Vector Search index named **`nutrition_vector_index`** on the **`nutrition_knowledge`** collection:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 384,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "metadata.category"
    },
    {
      "type": "filter",
      "path": "metadata.language"
    }
  ]
}
```

---

## Project Structure

```text
src/
├── app/
│   ├── (pages)/
│   │   ├── page.tsx                  # Auth-aware Home Dashboard / Landing view
│   │   ├── onboarding/               # 5-screen guided onboarding & first-analysis flow
│   │   ├── scan/                     # Food Analysis Hub (meal/photo, barcode, search)
│   │   ├── scan/results/             # Dedicated Food Analysis Results & corrections
│   │   ├── product/[barcode]/        # Product overview, deterministic score, AI & fallback
│   │   ├── compare/                  # Side-by-side product comparison
│   │   ├── tracker/                  # Daily food journal, staples, combos, OCR & water
│   │   ├── planner/                  # Goal-based meal planner & Hostel Mess Mode
│   │   ├── assistant/                # RAG-grounded AI Nutrition Companion
│   │   ├── reports/                  # Insights, trends & downloadable PDF export
│   │   ├── profile/                  # Health metrics, BMI/TDEE formulas & preferences
│   │   └── api-workbench/            # Built-in API testing console
│   └── api/
│       ├── auth/                 # register, login, refresh, logout, me
│       ├── products/             # search, [barcode], analyze, alternatives
│       ├── logs/                 # CRUD, estimate, parse-label, copy-yesterday
│       ├── staples/ & combos/    # Usual foods & saved meal combos
│       ├── mess-menu/ & planner/ # Mess menu upload/parse & meal plan generation
│       ├── assistant/ & rag/     # Companion chat, RAG ingest & vector query
│       ├── reports/              # Calorie & product nutrition reports
│       ├── water/, weight/, stats/
│       └── health/
├── lib/
│   └── rag/                      # embeddings.ts, ingest.ts, retrieve.ts
├── models/                       # Mongoose schemas (User, Product, FoodLog, NutritionKnowledge, etc.)
└── components/                   # AppShell & shared UI components
```
