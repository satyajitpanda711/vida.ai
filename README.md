<div align="center">

# Vida.ai

**Know what is inside your food.**

An evidence-backed **Food & Ingredient Intelligence Platform**, **Recipe Macro Extractor**, **Goal-Based Meal Planner**, and **Nutrition Journal** built for real-world diets—spanning packaged barcodes, 542 Indian whole foods, cooked Indian recipes, and Hostel / PG Mess Menus.

![Next.js](https://img.shields.io/badge/Next.js-16.5.1-111111?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-AI%20%2B%20Whisper-F55036?style=flat-square)
![RAG](https://img.shields.io/badge/RAG-multilingual--e5--small-66752A?style=flat-square)

</div>

---

## Why Vida.ai?

Most calorie trackers either rely on unverified crowdsourced entries or invent nutrition numbers with an LLM. **Vida.ai** separates **facts** from **explanations**:

1. **Nutrition Databases First:** Grounds foods in **Open Food Facts**, **USDA FoodData Central**, **IFCT 2017** (542 Indian raw foods), **INDB** (cooked Indian dishes), and **PubChem** (ingredient chemistry).
2. **Deterministic Scoring:** Computes auditable `1–100` health scores (`src/lib/scoring.ts`) from Nutri-Score, NOVA processing group, and WHO/NHS thresholds—never AI-invented scores.
3. **RAG-Grounded Explanations:** Retrieves peer-reviewed & guideline nutrition knowledge (`ICMR-NIN`, `WHO`, `FSSAI`, `NOVA`) with evidence-tier ranking before Groq explains the result.
4. **Full Transparency:** Clearly labels `verified_db`, `ocr_extracted`, `ai_estimated`, and `user_entered` data, shows `cachedAt` timestamps, and provides **Verify on Google** links so users never have to take numbers on blind faith.

---

## Architecture Overview

```mermaid
flowchart LR
    U["User Input (Photo / Barcode / URL / Text)"] --> R{"Route & Cache Check (AICache)"}
    R -->|Cache Hit| C["Return Cached JSON + cachedAt"]
    R -->|Cache Miss| D["Deterministic Databases (OFF / USDA / IFCT 2017 / INDB / PubChem)"]
    D --> S["Deterministic Scoring (scoring.ts)"]
    D --> V["Hybrid RAG Retrieval (multilingual-e5-small + MongoDB)"]
    S --> G["Groq LLM (Zod-validated JSON)"]
    V --> G
    G --> W["Save to AICache + Return Response"]
```

---

## Core Features

### 1. Multi-Modal Food & Barcode Intelligence (`/scan`, `/scan/results`, `/product/[barcode]`, `/compare`)
- **4 Analysis Modes:** Food photo upload, camera barcode scanner (`html5-qrcode`), Nutrition Facts label OCR (`tesseract.js`), and natural-language meal descriptions.
- **Auditable Health Score:** Deterministic `1–100` score breakdown with dietary conflict alerts (*Vegan*, *Vegetarian*, *Gluten-Free*, *Dairy-Free*, *Low Sugar*, *Keto*).
- **Ingredient Deep-Dive Modal:** Click any ingredient to inspect its role, health impact, and biochemical context powered by **RAG + PubChem**.
- **2-Stage Healthier Alternatives & Comparison:** Deterministically filters category peers for better macros before AI ranking, plus side-by-side comparison on `/compare`.
- **Graceful Failure & Recovery:** Dedicated fallback states for missing barcodes, partial OCR extraction, network errors, and manual nutrition entry.

### 2. Recipe Intelligence (`/recipes`)
- **Import Anywhere:** Paste a **YouTube link** (auto-extracts full video description + thumbnail), **Instagram caption / recipe text**, or **recipe screenshot** (OCR).
- **Diet Plan vs. Single Meal Detection:** Automatically flags full-day diet plans vs. single dishes so combined macros aren't mistaken for one meal.
- **Grounded Ingredient Macros:** Normalizes quantities (`1 katori`, `2 tbsp`, `200g`) and resolves nutrition through **IFCT 2017 → INDB → USDA → Groq fallback**.
- **Editable & Loggable:** Rename recipes inline, adjust servings with live recalculation, expand/collapse ingredients, verify nutrients on Google, and **Log 1 Serving** straight to your Journal.

### 3. Persistent AI Nutrition Companion (`/assistant`)
- **Per-User Chat Memory:** Persists conversation history in MongoDB (`ChatMessage`).
- **Live Context Awareness:** Reads today's remaining **Calorie / Protein / Carb / Fat** budget, your **Nutrition Memory** (staples, 7-day frequent foods, skipped-meal patterns), **RAG** guidelines, and **IFCT 2017** candidates, with 1-tap meal logging cards.

### 4. Daily Food Journal & Hostel Mess Planner (`/tracker`, `/planner`)
- **Immutable Meal Snapshots:** `FoodLog` stores `nutrientSnapshot` at log time so historical reports never drift, with `idempotencyKey` deduplication to prevent duplicate logs on retries.
- **5 Logging Modes:** AI Estimate (with `0.5x–2x` portion & extra oil/ghee adjusters), Label OCR, Real-Time Food Search, Manual Entry, and Barcode.
- **Hostel / PG Mess Mode:** Upload weekly mess menus (`PDF`, `XLSX`, `CSV`, or photo OCR) and generate 1-, 3-, or 7-day plans adapted to your mess menu + budget protein add-ons.
- **Planned ≠ Consumed:** Meal plans stay separate from `FoodLog` until confirmed with **`+ I Ate This`**.

### 5. Insights, Profile & Caching (`/reports`, `/profile`)
- **Analytics & PDF Export:** Weekly/monthly calorie trends, macro distribution, weight progress, and multi-page PDF export (`src/lib/pdf.ts`).
- **Transparent Health Formulas:** Profile displays live **BMI** and **Mifflin-St Jeor TDEE** calculations.
- **MongoDB AI Response Caching (`AICache`):** Deterministic SHA-256 caching across meal analysis, ingredient explanations, meal estimates, and meal plans with TTL eviction, `cachedAt` timestamps, and `force` refresh.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework** | Next.js 16.5.1 (App Router, Turbopack), React 19, TypeScript |
| **UI & Motion** | Google Stitch Editorial Design System (`Plus Jakarta Sans`, `Spline Sans Mono`), Framer Motion, Lucide Icons |
| **Database** | MongoDB & Mongoose (`User`, `Product`, `FoodLog`, `Recipe`, `RecipeImport`, `MealPlan`, `MessMenu`, `ChatMessage`, `NutritionKnowledge`, `AICache`) |
| **AI & Validation** | Groq SDK (`openai/gpt-oss-120b`, `whisper-large-v3-turbo`), Zod |
| **RAG & Embeddings** | `@huggingface/transformers` (`Xenova/multilingual-e5-small`, 384-dim), `@langchain/textsplitters`, MongoDB Atlas Vector Search + local cosine fallback |
| **Food & Document APIs** | Open Food Facts, USDA FoodData Central, `@ifct2017/compositions`, INDB, PubChem, `html5-qrcode`, `tesseract.js`, `pdf-parse`, `xlsx` |
| **Auth & Security** | `jose` (30-day JWTs in `httpOnly` cookies + `tokenVersion` revocation), `bcryptjs` |

---

## Getting Started

### 1. Prerequisites
- **Node.js 20+**
- **MongoDB** (local `mongodb://127.0.0.1:27017/vida-food` or MongoDB Atlas)
- A **[Groq API key](https://console.groq.com/)**

### 2. Install & Configure
```bash
npm install
```

Copy `.env.example` to `.env.local` (or `.env`) and set:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/vida-food
JWT_SECRET=replace-with-a-strong-32-plus-char-access-secret
JWT_REFRESH_SECRET=replace-with-a-strong-32-plus-char-refresh-secret
GROQ_API_KEY=gsk_your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b
RAG_TIMEOUT_MS=6000
```

### 3. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 4. Build, Lint & Test
```bash
# Typecheck
npx tsc --noEmit

# Production build & start
npm run build
npm run start

# ESLint
npm run lint

# Unit tests (scoring, fallback classification/idempotency, RAG ranking/dedup)
node --experimental-strip-types --test src/lib/scoring.test.mjs src/lib/fallback.test.mjs src/lib/rag/rag.test.mjs

# Optional: warm up RAG embeddings & corpus
curl http://localhost:3000/api/health?warmup=1
```

---

## MongoDB Atlas Vector Search Setup (Optional)

On local MongoDB, RAG automatically uses `local_hybrid_fallback`. On **MongoDB Atlas**, create a Vector Search index named **`nutrition_vector_index`** on the **`nutrition_knowledge`** collection:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 384,
      "similarity": "cosine"
    },
    { "type": "filter", "path": "metadata.category" },
    { "type": "filter", "path": "metadata.language" }
  ]
}
```

---

## Project Structure

```text
src/
├── app/
│   ├── (pages)/                  # Editorial UI routes
│   │   ├── page.tsx              # Auth-aware Home Dashboard / Landing view
│   │   ├── onboarding/           # Guided goal-first onboarding
│   │   ├── scan/ & scan/results/ # Food Analysis Hub & dedicated results
│   │   ├── product/[barcode]/    # Deterministic score, AI insights & ingredient modal
│   │   ├── recipes/              # Recipe Intelligence (URL / caption / screenshot)
│   │   ├── compare/              # Side-by-side product comparison
│   │   ├── tracker/              # Daily Food Journal, staples, combos, OCR & water
│   │   ├── planner/              # Meal Planner & Hostel Mess Mode
│   │   ├── assistant/            # Persistent RAG-grounded AI Companion
│   │   ├── reports/              # Trends, insights & PDF export
│   │   └── profile/              # BMI/TDEE transparency & preferences
│   └── api/                      # Next.js App Router REST endpoints
│       ├── auth/                 # register, login, refresh, logout, me
│       ├── products/             # search, [barcode], analyze, alternatives
│       ├── recipes/              # import, [id], [id]/recalculate, [id]/log
│       ├── logs/                 # CRUD, estimate, parse-label, copy-yesterday
│       ├── staples/ & combos/    # Usual foods & saved meal combos
│       ├── mess-menu/ & planner/ # Mess menu upload/parse & meal plan generation
│       ├── assistant/ & rag/     # Per-user companion chat, RAG ingest & query
│       └── reports/, water/, weight/, stats/, health/
├── lib/
│   ├── recipes/                  # Source extraction, Whisper transcription, nutrition & pipeline
│   ├── rag/                      # embeddings.ts, ingest.ts, retrieve.ts, scoring.ts
│   └── schemas/                  # Zod schemas (index + recipe.ts)
├── models/                       # Mongoose schemas (User, Product, FoodLog, Recipe, AICache, etc.)
└── components/                   # AppShell, FoodAnalyzer, ToastProvider & fallback components
```
