# VIDA AI — Project Overview, Features & Interview Architecture Guide

**Tagline:** *Know what you eat. Understand what it does.*  
**VIDA AI** is a full-stack **Nutrition Intelligence, Goal-Based Meal Planning & Food Journal** platform built with **Next.js 16 (App Router, TypeScript)**, **MongoDB (Mongoose)**, **Groq AI**, **Open Food Facts**, and **IFCT 2017 (Indian Food Composition Tables)**.

Rather than forcing users to adapt to a generic Western calorie counter, VIDA AI adapts to the user's real environment—including packaged foods, 542 regional Indian whole foods, and **Hostel / PG Mess Menus**.

---

## 1. Tech Stack

| Layer | Technology | Why It Was Chosen |
| :--- | :--- | :--- |
| **Frontend & API** | Next.js 16.5.1 (App Router, Turbopack, TypeScript) | Unified full-stack React UI (`src/app/(pages)/*`) & REST API route handlers with `Plus Jakarta Sans` + `Spline Sans Mono`, fixed collapsible sidebar, and 5-destination mobile nav. |
| **Design System** | Google Stitch Editorial (`DESIGN.md`) | High-contrast `#FFFFFF` / `#111111` / `#66752A` / `#283D16` palette, `0px` rectangular geometry, flat `1px` borders, and zero drop-shadows. |
| **Animations & Icons** | `framer-motion`, `lucide-react` | Spring-based `layoutId` pill transitions, animated SVG nutrition rings, and responsive botanical UI. |
| **Database** | MongoDB (`vida-food`) + Mongoose ODM | Document storage for `User`, `Product`, `FoodLog`, `SavedFood`, `MealCombo`, `MessMenu`, `SavedMealPlan`, `WaterLog`, and `WeightLog`. |
| **Validation** | `zod` | Strict runtime validation for API inputs and **every AI JSON output** before persisting to MongoDB. |
| **Authentication** | `jose` (JWT) + `bcryptjs` | Short-lived 15m access tokens + 7d rotating refresh tokens (`tokenVersion`) stored in `httpOnly` cookies. |
| **Deterministic Scoring** | Pure TypeScript (`src/lib/scoring.ts`) | Auditable 1–100 health score computed from Nutri-Score, NOVA group, and WHO/NHS per-100g thresholds. |
| **AI Engine** | `groq-sdk` (`openai/gpt-oss-120b`) | Structured JSON generation with automatic `json_validate_failed` fallback & Zod enforcement. |
| **Food Directories** | Open Food Facts v2 + `@ifct2017/compositions` | Global packaged food barcodes paired with 542 Indian whole/regional foods (searchable in regional languages). |
| **RAG Knowledge Engine** | `@huggingface/transformers` (`Xenova/multilingual-e5-small`), `@langchain/textsplitters`, MongoDB Vector Search | 384-dim local multilingual embeddings, 8-domain nutrition corpus with `evidenceTier` metadata, hybrid vector + keyword + evidence-aware reranking, and local cosine fallback. |
| **Document, Label & PDF** | `html5-qrcode`, `tesseract.js`, `xlsx`, `pdf-parse`, `src/lib/pdf.ts` | Camera barcode scanning, Nutrition Facts label OCR with partial-extraction fallback, Excel/CSV/PDF Hostel Mess Menu extraction, and pure-TS multi-page PDF report export. |

---

## 2. Core Features & Implementation Details

### A. Auth-Aware `/` Landing & 2-Step Fitness Onboarding (`/`, `/register`, `/login`)
* **Auth-Aware Root Route** ([src/app/page.tsx](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/app/page.tsx), [src/components/LandingView.tsx](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/components/LandingView.tsx)):
  * Signed-out visitors see a full-width botanical landing page with live sample scans and a **Try 1-Time Scan** CTA.
  * Signed-in users immediately see their **Dashboard** (Calorie/Macro ring, Quick Actions, Weekly Chart, Today's Meals, Logging Streak, Hydration quick-add, Protein Nudge, **Planned vs. Actual** summary, and **Today's Mess** card).
* **2-Step Onboarding** ([src/app/register/page.tsx](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/app/register/page.tsx), [src/app/api/auth/register/route.ts](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/app/api/auth/register/route.ts)):
  * Collects **height, weight, age, gender, activity level, fitness goal (`lose`/`maintain`/`gain`), living setup (`hostel_mess`/`hostel_self`/`home_kitchen`), and dietary preferences**, auto-calculating daily calorie & macro targets via **Mifflin-St Jeor** and seeding the initial `WeightLog`.

### B. Conventional JWT Authentication (`src/lib/auth.ts`, `/api/auth/*`)
* 15-minute HS256 access tokens (`vida_access_token`) + 7-day rotating refresh tokens (`vida_refresh_token` with `tokenVersion` revocation) in `httpOnly`, `sameSite: 'lax'` cookies.
* `AuthProvider.tsx` intercepts `401` responses in `apiFetch`, silently rotates tokens via `/api/auth/refresh`, and retries the request.

### C. Barcode Scanner, 1-Time Guest Limit & Real-Time Search (`/scan`, `/api/products/search`)
* Camera barcode scanning via `html5-qrcode` + debounced real-time search (`300ms` + `AbortController`) across **MongoDB**, **IFCT 2017**, and **Open Food Facts**.
* Guests get **1 free custom scan** (`vida_guest_scan_used` in `localStorage`) plus unlimited sample scans before being prompted to sign up.

### D. Deterministic Health Score, AI Analysis & Ingredient Modal (`/product/[barcode]`)
* **Deterministic Nutrition Scoring Engine** ([src/lib/scoring.ts](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/lib/scoring.ts)):
  * Computes a reproducible `1–100` `healthScore`, `verdict`, and `scoreBreakdown[]` from **Nutri-Score**, **NOVA processing group**, and **per-100g sugar, saturated fat, sodium, protein, and fiber thresholds**.
  * Groq AI **explains** the deterministic score rather than inventing one, and the UI displays the auditable **Scientific Score Breakdown** pills.
* **Separate `per100g` & `perServing` Storage** ([src/models/Product.ts](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/models/Product.ts)) with 7-day MongoDB caching.
* **Clickable Ingredient Deep-Dive Modal** (`/api/ingredients/explain`): Clicking any ingredient opens an animated modal explaining what it is, why it's in the food, body effects, and who should avoid it.
* **Allergen & Diet Conflict Guardrails**: Cross-checks ingredients and macros against `user.dietaryPreferences` (*Vegan*, *Vegetarian*, *Gluten-Free*, *Dairy-Free*, *Low Sugar*, *Keto*).

### E. Deterministically Pre-Filtered Alternatives & Side-by-Side Comparison (`/compare`)
* **2-Stage Alternatives** (`/api/products/[barcode]/alternatives`): Fetches real category peers (Open Food Facts or IFCT 2017), deterministically filters for better nutritional metrics *before* AI ranking, and strips any hallucinated barcodes.
* **Side-by-Side Comparison** ([src/app/compare/page.tsx](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/app/compare/page.tsx)): Compares any 2 products across Health Score, Calories, Protein, Sugar, Fiber, Fat, Saturated Fat, Sodium, NOVA, and Nutri-Score.

### F. Hostel Mess Mode & Goal-Based Meal Planning (`/planner`)
* **Mess Menu Import & Recurring Templates** ([src/models/MessMenu.ts](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/models/MessMenu.ts), `/api/mess-menu`, `/api/mess-menu/parse`):
  * Upload **PDF (`pdf-parse`)**, **Excel/CSV (`xlsx`)**, **Photo OCR (`tesseract.js`)**, or pasted text → Groq extracts a Monday–Sunday schedule (`breakfast`, `lunch`, `snacks`, `dinner`) into an **editable preview** → save as reusable templates (`Week A`, `Week B`, etc.).
* **Goal-Based Meal Planner (`Planned ≠ Consumed`)** ([src/models/MealPlan.ts](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/models/MealPlan.ts), `/api/planner/generate`, `/api/planner/save`):
  * Configure **duration (1, 3, or 7 days)**, custom **Calories / Protein / Carbs / Fat** targets (**"Use my daily targets"** 1-click fill), **meal slot selection**, and **multilingual diet notes** (understands Hindi, Hinglish, Marathi, Tamil, etc.; outputs in English).
  * For `hostel_mess` users, adapts the plan to their active mess menu + budget-friendly protein add-ons.
  * Saving a plan stores it as **Planned** (never auto-logged to `FoodLog`). Users confirm meals with **`+ I Ate This`**, and the Dashboard compares **Planned vs. Actual** calories and protein.

### G. Daily Food Journal (`/tracker`)
* **Immutable Nutrient Snapshots** ([src/models/FoodLog.ts](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/models/FoodLog.ts)): Stores `nutrientSnapshot` and `sourceReferenceSnapshot` at log time so historical entries never change.
* **5 Logging Modes**:
  1. **✨ AI Estimate** (`/api/logs/estimate`) with live **Portion (`0.5x / 1x / 1.5x / 2x`)** and **Extra Oil/Ghee (`None / +1 tsp / +1 tbsp / +2 tbsp`)** adjusters.
  2. **📷 Scan Label (OCR)** (`tesseract.js` + `/api/logs/parse-label`).
  3. **Search Foods** (real-time IFCT 2017 + Open Food Facts).
  4. **Manual Entry** & **By Barcode**.
* **My Staples & Meal Combos** (`/api/staples/*`, `/api/combos/*`), **Copy Yesterday** (`/api/logs/copy-yesterday`), **8-Glass Water Intake** (`/api/water`), **Body Weight** (`/api/weight`), **Daily Notes**, and **CSV Export**.

### H. Context-Aware AI Nutrition Companion + Nutrition Memory (`/assistant`)
* [src/app/assistant/page.tsx](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/app/assistant/page.tsx), [src/app/api/assistant/chat/route.ts](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/app/api/assistant/chat/route.ts):
  * Automatically reads today's `FoodLog` remaining **Calorie / Protein / Carb / Fat** budget, **Nutrition Memory** (top `SavedFood` staples, 7-day frequent foods, skipped-meal patterns, `dietaryPreferences`), and grounded **IFCT 2017** candidates.
  * Recommends meals that fit the user's exact remaining budget with **1-tap `+ Log`** buttons.

### I. Profile, Reports & Developer Console (`/profile`, `/reports`, `/api-workbench`)
* **Profile** ([src/app/profile/page.tsx](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/app/profile/page.tsx)): Live **BMI ring** (synced with latest `WeightLog`), **Body Progress** chart, **TDEE Calculator**, **Living Setup**, and **Dietary Preferences**.
* **Reports** ([src/app/reports/page.tsx](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/app/reports/page.tsx)): 5-tab analytics dashboard with KPI wave cards, **Calorie Intake vs Goal** chart, **Macronutrient Distribution** donut, **Weight Progress**, **AI Insights**, and **PDF Export**.
* **API Console** ([src/app/api-workbench/page.tsx](file:///f:/Projects/agentic%20and%20genai/vida-ai/src/app/api-workbench/page.tsx)): Built-in interactive REST workbench.

---

### 3. Key Interview Talking Points (Engineering & System Design)

1. **Deterministic Logic First, AI for Explanation & Structuring:**
   * Health scores are calculated deterministically in `src/lib/scoring.ts`; healthier alternatives are deterministically filtered before Groq ranks them; and all LLM outputs pass through Zod schemas + automatic `json_validate_failed` fallback in `src/lib/groq.ts`.
2. **RAG-Grounded Nutrition Knowledge Engine (`src/lib/rag/`):**
   * **Separation of Concerns:** Food recognition/description, nutrition databases (Open Food Facts / IFCT 2017), deterministic scoring (`src/lib/scoring.ts`), scientific knowledge retrieval (`src/lib/rag/retrieve.ts`), and natural-language explanation (`src/lib/groq.ts`) are decoupled.
   * **Evidence-Aware Hybrid Retrieval:** Combines `0.75 * vectorScore + 0.25 * keywordScore` with a bounded 15% `evidenceTier` multiplier (`tier_1_guideline` > `tier_2_peer_reviewed` > `tier_3_reference` > `unverified`) applied **only** above a minimum relevance floor (`0.22`) so authoritative but irrelevant chunks never outrank relevant ones.
   * **Resilience & Citations:** Deduplicates sources by `documentId`, falls back to in-process `cosineSimilarity` when Atlas `$vectorSearch` is unavailable, enforces a `4.5s` timeout (`unavailable` mode), and attaches verified source metadata server-side in `/api/ingredients/explain`, `/api/analyze/meal`, and `/api/assistant/chat` so the LLM never invents citations.
3. **Failure-Handling, Data Provenance & Idempotent Logging:**
   * **4-Tier Data Provenance:** UI explicitly distinguishes `verified_db`, `ocr_extracted`, `ai_estimated`, and `user_entered` (`AnalysisConfidenceIndicator.tsx`), never inventing `0` for missing OCR/manual fields.
   * **Graceful Fallbacks:** Missing barcodes (`404`) offer label OCR, name search, and manual product submission (`POST /api/products/[barcode]`); failed food/OCR analyses preserve uploaded images and inputs across retries (`FoodAnalysisFailure`, `OCRFailureState`, `ManualNutritionEntry`).
   * **Idempotent Meal Logging:** `FoodLog` supports a sparse-unique `idempotencyKey` per `userId` so retrying a failed network request returns `{ log, deduplicated: true }` without creating duplicate entries.
4. **Planned ≠ Consumed & Immutable Log Snapshots:**
   * `SavedMealPlan` (*intent*) is strictly separated from `FoodLog` (*actual consumption*), enabling **Planned vs. Actual** tracking without polluting history, while `nutrientSnapshot` protects historical logs from upstream database edits.
5. **Adapting to Real User Environments (Hostel Mess + IFCT 2017):**
   * Combining global packaged barcodes (Open Food Facts) with 542 Indian whole foods (`@ifct2017/compositions` configured via `serverExternalPackages` in `next.config.ts`) and recurring **Hostel Mess Menu** templates solves real-world adherence gaps.
6. **Security & Session Hygiene:**
   * 30-day HS256 access/refresh JWTs with `tokenVersion` revocation and `httpOnly` cookies.
