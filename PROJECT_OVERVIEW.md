# Vida.ai — Project Overview, Features & Interview Architecture Guide

**Tagline:** *Know what is inside your food.*  
**Vida.ai** is a full-stack **Food & Ingredient Intelligence, Goal-Based Meal Planning & Nutrition Journal** platform built with **Next.js 16 (App Router, TypeScript)**, **MongoDB (Mongoose)**, **Groq AI**, **Open Food Facts**, **USDA FoodData Central**, **IFCT 2017**, **INDB (Indian Nutrient Databank)**, and **PubChem**.

Rather than forcing users to adapt to a generic Western calorie counter, Vida.ai adapts to the user's real environment—covering packaged barcodes, 542 regional Indian raw ingredients, cooked Indian dishes, and **Hostel / PG Mess Menus**.

---

## 1. Tech Stack

| Layer | Technology | Why It Was Chosen |
| :--- | :--- | :--- |
| **Frontend & API** | Next.js 16.5.1 (App Router, Turbopack, TypeScript) | Unified full-stack React UI (`src/app/(pages)/*`) & REST API route handlers with `Plus Jakarta Sans` + `Spline Sans Mono`, fixed collapsible desktop sidebar, and 5-destination mobile bottom nav. |
| **Design System** | Google Stitch Editorial (`DESIGN.md`) | High-contrast `#FFFFFF` / `#111111` / `#66752A` / `#283D16` palette, `0px` rectangular geometry, flat `1px` borders, and zero drop-shadows. |
| **Animations & UX** | `framer-motion`, `lucide-react`, `ToastProvider` | Spring-based transitions, animated SVG nutrition rings, Apple-style landing scroll choreography, and global toast notifications. |
| **Database** | MongoDB + Mongoose ODM (`src/models/*`) | Document storage for `User`, `Product`, `FoodLog`, `SavedFood`, `MealCombo`, `MessMenu`, `MealPlan`, `WaterLog`, `WeightLog`, `ChatMessage`, `NutritionKnowledge`, and `AICache`. |
| **Validation** | `zod` (`src/lib/schemas.ts`) | Strict runtime validation for API inputs and **every AI JSON output** before persisting to MongoDB. |
| **Authentication** | `jose` (JWT) + `bcryptjs` (`src/lib/auth.ts`) | 30-day HS256 access/refresh tokens with `tokenVersion` revocation stored in `httpOnly` cookies. |
| **Deterministic Scoring** | Pure TypeScript (`src/lib/scoring.ts`) | Auditable 1–100 health score computed from Nutri-Score, NOVA group, and WHO/NHS per-100g thresholds. |
| **AI Engine & Caching** | `groq-sdk` + `AICache` (`src/lib/groq.ts`, `src/lib/ai-cache.ts`) | Structured JSON generation with automatic `json_validate_failed` fallback, Zod enforcement, SHA-256 MongoDB caching (`cached`, `cachedAt`, TTL eviction), and `force` refresh. |
| **Nutrition & Chemical Data** | Open Food Facts, USDA FDC, IFCT 2017, INDB, PubChem | Multi-source food composition: packaged barcodes, lab-verified micronutrients, 542 Indian raw foods, cooked Indian recipes, and biochemical ingredient data. |
| **RAG Knowledge Engine** | `@huggingface/transformers` (`Xenova/multilingual-e5-small`), `@langchain/textsplitters`, MongoDB Vector Search | 384-dim local multilingual embeddings, 8-domain nutrition corpus with `evidenceTier` metadata, hybrid vector + keyword + evidence-aware reranking, and local cosine fallback. |
| **Document, Label & PDF** | `html5-qrcode`, `tesseract.js`, `xlsx`, `pdf-parse`, `src/lib/pdf.ts` | Camera barcode scanning, Nutrition Facts label OCR with partial-extraction fallback, Excel/CSV/PDF Hostel Mess Menu extraction, and pure-TS multi-page PDF report export. |

---

## 2. Core Features & Implementation Details

### A. Auth-Aware `/` Landing & Onboarding (`/`, `/register`, `/login`, `/onboarding`)
* **Auth-Aware Root Route** ([src/app/page.tsx](file:///d:/Active%20Projects/vida.ai/src/app/page.tsx), [src/components/LandingView.tsx](file:///d:/Active%20Projects/vida.ai/src/components/LandingView.tsx)):
  * Signed-out visitors see a Dia-inspired editorial landing page with scroll animations, live sample scans, and a **Try 1-Time Scan** CTA.
  * Signed-in users immediately see their **Home Dashboard** (Calorie/Macro ring, Analyze Your Food hero, Daily Rhythm & Insights, Weekly Pattern, Recent Meals, Logging Streak, Hydration quick-add, Protein Nudge, **Planned vs. Actual** summary, and **Today's Mess** card).
* **Goal-First Onboarding** ([src/components/OnboardingFlow.tsx](file:///d:/Active%20Projects/vida.ai/src/components/OnboardingFlow.tsx), [src/app/api/auth/register/route.ts](file:///d:/Active%20Projects/vida.ai/src/app/api/auth/register/route.ts)):
  * Collects **fitness goal (`lose`/`maintain`/`gain`/`eat_healthier`), height, weight, age, gender, activity level, living setup (`hostel_mess`/`hostel_self`/`home_kitchen`), and dietary preferences**, auto-calculating daily calorie & macro targets via **Mifflin-St Jeor** and seeding the initial `WeightLog`.

### B. Conventional JWT Authentication (`src/lib/auth.ts`, `/api/auth/*`)
* 30-day HS256 access tokens (`vida_access_token`) + rotating refresh tokens (`vida_refresh_token` with `tokenVersion` revocation) in `httpOnly`, `sameSite: 'lax'` cookies.
* `AuthProvider.tsx` intercepts `401` responses in `apiFetch`, silently rotates tokens via `/api/auth/refresh`, and retries the request.

### C. Food Analysis Hub, Results & Verification (`/scan`, `/scan/results`, `/api/analyze/meal`)
* **Multi-Modal Food Analysis** ([src/components/FoodAnalyzer.tsx](file:///d:/Active%20Projects/vida.ai/src/components/FoodAnalyzer.tsx)):
  * Supports **meal descriptions**, **food photos**, **barcode scanning** (`html5-qrcode`), and **nutrition label OCR** (`tesseract.js`).
  * Grounds meal analysis with **INDB cooked Indian dishes** ([src/lib/indb.ts](file:///d:/Active%20Projects/vida.ai/src/lib/indb.ts)) and **RAG scientific context** ([src/lib/rag/retrieve.ts](file:///d:/Active%20Projects/vida.ai/src/lib/rag/retrieve.ts)).
* **Transparency, Cache Timestamps & Google Verification** ([src/lib/verify-links.ts](file:///d:/Active%20Projects/vida.ai/src/lib/verify-links.ts)):
  * Displays whether a result was **Cached** or freshly **Analyzed** along with its exact `cachedAt` timestamp, a **Refresh** button (`force: true`) to bypass the cache, and a **Google** external verification link so users can cross-check any meal or product independently.
* **Guest Limit & Real-Time Search** (`/api/products/search`):
  * Debounced real-time search across **MongoDB**, **IFCT 2017**, **USDA FoodData Central**, and **Open Food Facts**. Guests get 1 free custom scan before sign-up.

### D. Deterministic Health Score, Product Analysis & Ingredient Modal (`/product/[barcode]`)
* **Deterministic Nutrition Scoring Engine** ([src/lib/scoring.ts](file:///d:/Active%20Projects/vida.ai/src/lib/scoring.ts)):
  * Computes a reproducible `1–100` `healthScore`, `verdict`, and `scoreBreakdown[]` from **Nutri-Score**, **NOVA processing group**, and **per-100g sugar, saturated fat, sodium, protein, and fiber thresholds**.
  * Groq AI **explains** the deterministic score rather than inventing one, and the UI displays the auditable **Scientific Score Breakdown** pills alongside a **Verify on Google** link.
* **Separate `per100g` & `perServing` Storage** ([src/models/Product.ts](file:///d:/Active%20Projects/vida.ai/src/models/Product.ts)) with 7-day MongoDB caching.
* **Clickable Ingredient Deep-Dive Modal** (`/api/ingredients/explain`, [src/lib/pubchem.ts](file:///d:/Active%20Projects/vida.ai/src/lib/pubchem.ts)):
  * Clicking any ingredient queries **RAG + PubChem** and explains what it is, why it's in the food, body effects, and who should avoid it—displaying `cachedAt` and a **Verify on Google** link.
* **Allergen & Diet Conflict Guardrails**: Cross-checks ingredients and macros against `user.dietaryPreferences` (*Vegan*, *Vegetarian*, *Gluten-Free*, *Dairy-Free*, *Low Sugar*, *Keto*).

### E. Deterministically Pre-Filtered Alternatives & Side-by-Side Comparison (`/compare`)
* **2-Stage Alternatives** (`/api/products/[barcode]/alternatives`): Fetches real category peers (Open Food Facts or IFCT 2017), deterministically filters for better nutritional metrics *before* AI ranking, and strips any hallucinated barcodes.
* **Side-by-Side Comparison** ([src/app/(pages)/compare/page.tsx](file:///d:/Active%20Projects/vida.ai/src/app/(pages)/compare/page.tsx)): Compares any 2 products across Health Score, Calories, Protein, Sugar, Fiber, Fat, Saturated Fat, Sodium, NOVA, and Nutri-Score.

### F. Hostel Mess Mode & Goal-Based Meal Planning (`/planner`)
* **Mess Menu Import & Recurring Templates** ([src/models/MessMenu.ts](file:///d:/Active%20Projects/vida.ai/src/models/MessMenu.ts), `/api/mess-menu`, `/api/mess-menu/parse`):
  * Upload **PDF (`pdf-parse`)**, **Excel/CSV (`xlsx`)**, **Photo OCR (`tesseract.js`)**, or pasted text → Groq extracts a Monday–Sunday schedule (`breakfast`, `lunch`, `snacks`, `dinner`) into an **editable preview** → save as reusable templates.
* **Goal-Based Meal Planner (`Planned ≠ Consumed`)** ([src/models/MealPlan.ts](file:///d:/Active%20Projects/vida.ai/src/models/MealPlan.ts), `/api/planner/generate`, `/api/planner/save`):
  * Configure **duration (1, 3, or 7 days)**, custom **Calories / Protein / Carbs / Fat** targets (**"Use my daily targets"** 1-click fill), **meal slot selection**, and **multilingual diet notes**.
  * Responses are cached for 7 days via `AICache` (`cachedAt` shown in the plan header). Saving a plan stores it as **Planned** (never auto-logged to `FoodLog`); users confirm meals with **`+ I Ate This`**.

### G. Daily Food Journal (`/tracker`)
* **Immutable Nutrient Snapshots** ([src/models/FoodLog.ts](file:///d:/Active%20Projects/vida.ai/src/models/FoodLog.ts)): Stores `nutrientSnapshot` and `sourceReferenceSnapshot` at log time so historical entries never drift.
* **5 Logging Modes**: AI Estimate (`/api/logs/estimate` with `AICache`, live portion `0.5x–2x` & extra oil/ghee adjusters), Label OCR (`/api/logs/parse-label`), Food Search (IFCT 2017 + USDA + Open Food Facts), Manual Entry, and Barcode.
* **My Staples & Meal Combos** (`/api/staples/*`, `/api/combos/*`), **Copy Yesterday** (`/api/logs/copy-yesterday`), **Water Intake** (`/api/water`), **Body Weight** (`/api/weight`), and **CSV Export**.

### H. Persistent Per-User AI Nutrition Companion (`/assistant`)
* [src/app/(pages)/assistant/page.tsx](file:///d:/Active%20Projects/vida.ai/src/app/(pages)/assistant/page.tsx), [src/app/api/assistant/chat/route.ts](file:///d:/Active%20Projects/vida.ai/src/app/api/assistant/chat/route.ts), [src/models/ChatMessage.ts](file:///d:/Active%20Projects/vida.ai/src/models/ChatMessage.ts):
  * Persists conversation history per user (`GET`, `POST`, `DELETE /api/assistant/chat`).
  * Automatically reads today's `FoodLog` remaining **Calorie / Protein / Carb / Fat** budget, **Nutrition Memory** (top `SavedFood` staples, 7-day frequent foods, skipped-meal patterns, `dietaryPreferences`), **RAG** knowledge, and **IFCT 2017** candidates, with **1-tap `+ Log`** meal cards.

### I. Profile & Reports (`/profile`, `/reports`)
* **Profile** ([src/app/(pages)/profile/page.tsx](file:///d:/Active%20Projects/vida.ai/src/app/(pages)/profile/page.tsx)): Live **BMI ring** with transparent formula breakdown, **Body Progress** chart, **TDEE Calculator**, **Living Setup**, and **Dietary Preferences**.
* **Reports** ([src/app/(pages)/reports/page.tsx](file:///d:/Active%20Projects/vida.ai/src/app/(pages)/reports/page.tsx)): 5-tab analytics dashboard with **Calorie Intake vs Goal** chart, **Macronutrient Distribution**, **Weight Progress**, **AI Insights**, and multi-page **PDF Export**.

---

### 3. Key Interview Talking Points (Engineering & System Design)

1. **Deterministic Logic First, AI for Explanation & Structuring:**
   * Health scores are calculated deterministically in `src/lib/scoring.ts`; healthier alternatives are deterministically filtered before Groq ranks them; and all LLM outputs pass through Zod schemas + automatic `json_validate_failed` fallback in `src/lib/groq.ts`.
2. **RAG-Grounded Nutrition Knowledge Engine (`src/lib/rag/`):**
   * **Separation of Concerns:** Food recognition/description, nutrition databases (Open Food Facts / USDA / IFCT 2017 / INDB / PubChem), deterministic scoring (`src/lib/scoring.ts`), scientific knowledge retrieval (`src/lib/rag/retrieve.ts`), and natural-language explanation (`src/lib/groq.ts`) are decoupled.
   * **Evidence-Aware Hybrid Retrieval:** Combines `0.75 * vectorScore + 0.25 * keywordScore` with a bounded 15% `evidenceTier` multiplier (`tier_1_guideline` > `tier_2_peer_reviewed` > `tier_3_reference` > `unverified`) applied **only** above a minimum relevance floor (`0.22`).
   * **Resilience & Citations:** Deduplicates sources by `documentId`, falls back to in-process cosine similarity when Atlas `$vectorSearch` is unavailable, enforces a configurable timeout, and attaches verified source metadata server-side so the LLM never invents citations.
3. **Persistent AI Response Caching (`src/models/AICache.ts`, `src/lib/ai-cache.ts`):**
   * Hashes normalized request inputs with SHA-256 into namespaced cache keys (`meal_analysis`, `ingredient_explain`, `meal_estimate`, `meal_plan`) with MongoDB TTL indexes (`30d` / `7d`), non-fatal cache fallback, `cached` + `cachedAt` transparency in the UI, and `force: true` cache bypass.
4. **Failure-Handling, Data Provenance & Idempotent Logging:**
   * **4-Tier Data Provenance:** UI explicitly distinguishes `verified_db`, `ocr_extracted`, `ai_estimated`, and `user_entered` (`AnalysisConfidenceIndicator.tsx`), never inventing `0` for missing OCR/manual fields.
   * **Graceful Fallbacks:** Missing barcodes (`404`) offer label OCR, name search, and manual product submission (`POST /api/products/[barcode]`); failed food/OCR analyses preserve uploaded images and inputs across retries (`FoodAnalysisFailure`, `OCRFailureState`, `ManualNutritionEntry`).
   * **Idempotent Meal Logging:** `FoodLog` supports a sparse-unique `idempotencyKey` per `userId` so retrying a failed network request returns `{ log, deduplicated: true }` without creating duplicate entries.
5. **Planned ≠ Consumed & Immutable Log Snapshots:**
   * `MealPlan` (*intent*) is strictly separated from `FoodLog` (*actual consumption*), enabling **Planned vs. Actual** tracking without polluting history, while `nutrientSnapshot` protects historical logs from upstream database edits.
6. **Security & Session Hygiene:**
   * 30-day HS256 access/refresh JWTs with `tokenVersion` revocation and `httpOnly` cookies; developer API workbench removed from user-facing navigation.
