import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { connectDB } from '@/lib/mongodb';
import { NutritionKnowledge, type EvidenceTier } from '@/models/NutritionKnowledge';
import { embedPassage } from '@/lib/rag/embeddings';

export type KnowledgeCategory =
  | 'macronutrients'
  | 'micronutrients'
  | 'ingredients'
  | 'allergens'
  | 'food_processing'
  | 'indian_nutrition'
  | 'food_safety'
  | 'dietary_requirements';

export interface KnowledgeDocumentInput {
  documentId: string;
  title: string;
  source: string;
  sourceName?: string;
  sourceUrl?: string;
  evidenceTier?: EvidenceTier;
  publicationDate?: string;
  lastVerifiedAt?: string;
  category: KnowledgeCategory | string;
  language?: string;
  version?: number;
  content: string;
}

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 450,
  chunkOverlap: 75,
});

function cleanDocumentText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Cleans, chunks with LangChain RecursiveCharacterTextSplitter, embeds with E5,
 * and upserts versioned chunks with evidence metadata into `nutrition_knowledge`.
 */
export async function ingestNutritionDocument(
  doc: KnowledgeDocumentInput
): Promise<{ documentId: string; chunksInserted: number }> {
  await connectDB();

  const cleaned = cleanDocumentText(doc.content);
  const chunks = await splitter.splitText(cleaned);

  const verifiedAt = doc.lastVerifiedAt ? new Date(doc.lastVerifiedAt) : new Date();
  const validChunks = chunks.map((c) => c.trim()).filter(Boolean);
  const embeddings = await Promise.all(validChunks.map((chunkText) => embedPassage(chunkText)));

  const ops = validChunks.map((chunkText, i) => ({
    updateOne: {
      filter: {
        'metadata.documentId': doc.documentId,
        'metadata.chunkIndex': i,
      },
      update: {
        $set: {
          content: chunkText,
          metadata: {
            documentId: doc.documentId,
            title: doc.title,
            source: doc.source,
            sourceName: doc.sourceName ?? doc.source,
            sourceUrl: doc.sourceUrl,
            evidenceTier: doc.evidenceTier ?? 'tier_3_reference',
            publicationDate: doc.publicationDate,
            lastVerifiedAt: verifiedAt,
            category: doc.category,
            language: doc.language ?? 'en',
            version: doc.version ?? 1,
            chunkIndex: i,
          },
          embedding: embeddings[i],
        },
      },
      upsert: true,
    },
  }));

  if (ops.length > 0) {
    await NutritionKnowledge.bulkWrite(ops, { ordered: false });
  }
  await NutritionKnowledge.deleteMany({
    'metadata.documentId': doc.documentId,
    'metadata.chunkIndex': { $gte: ops.length },
  });

  return {
    documentId: doc.documentId,
    chunksInserted: ops.length,
  };
}

export const DEFAULT_NUTRITION_CORPUS: KnowledgeDocumentInput[] = [
  {
    documentId: 'icmr-nin-macronutrients-2024',
    title: 'ICMR-NIN Protein & Macronutrient Pairing Guidelines',
    source: 'ICMR-NIN Dietary Guidelines for Indians (2024)',
    sourceName: 'ICMR-NIN',
    sourceUrl: 'https://www.nin.res.in/dietaryguidelines/index.html',
    evidenceTier: 'tier_1_guideline',
    publicationDate: '2024',
    category: 'macronutrients',
    language: 'en',
    version: 2,
    content: `Adults require roughly 0.83g of protein per kg body weight per day for baseline maintenance, while physically active individuals and those in fat-loss phases benefit from 1.2g to 1.8g per kg body weight to preserve lean mass and improve satiety. In Indian diets, pairing cereals with pulses (such as dal with roti or rice, rajma chawal, or khichdi) complements limiting amino acids like lysine and methionine. Complex carbohydrates with dietary fiber slow post-meal glucose spikes, whereas refined carbohydrates and free sugars digest rapidly.`,
  },
  {
    documentId: 'icmr-nin-micronutrients-2024',
    title: 'ICMR-NIN Micronutrients & Bioavailability in Indian Diets',
    source: 'ICMR-NIN Dietary Guidelines for Indians (2024)',
    sourceName: 'ICMR-NIN',
    sourceUrl: 'https://www.nin.res.in/dietaryguidelines/index.html',
    evidenceTier: 'tier_1_guideline',
    publicationDate: '2024',
    category: 'micronutrients',
    language: 'en',
    version: 1,
    content: `Plant-based non-heme iron from lentils, spinach, and millets has lower bioavailability than heme iron, but pairing iron-rich meals with vitamin C sources such as lemon juice, amla, or tomatoes significantly enhances absorption. Conversely, drinking tea or coffee immediately with meals inhibits non-heme iron uptake due to tannins and polyphenols. Vitamin B12 is naturally absent in unfortified plant foods, making fortified dairy, eggs, or supplementation important for strict vegetarians and vegans.`,
  },
  {
    documentId: 'ingredients-fats-sweeteners-emulsifiers',
    title: 'Common Packaged Food Ingredients: Oils, Sugars & Emulsifiers',
    source: 'WHO / FAO / FSSAI Ingredient Reference',
    sourceName: 'WHO & FSSAI',
    evidenceTier: 'tier_2_peer_reviewed',
    publicationDate: '2023',
    category: 'ingredients',
    language: 'en',
    version: 1,
    content: `Palm oil is high in saturated fatty acids (roughly 50% palmitic acid); frequent high intake raises LDL cholesterol compared to unsaturated oils like mustard, groundnut, or olive oil. Refined wheat flour (maida) removes bran and germ, lowering fiber and micronutrients compared to whole wheat atta. Emulsifiers such as soy lecithin (E322) stabilize oil-water mixtures in chocolate and spreads and are generally recognized as safe at typical food levels, though ultra-processed formulations combining emulsifiers, palm oil, and refined sugar are calorie-dense and low in satiety.`,
  },
  {
    documentId: 'fssai-codex-allergen-guidance',
    title: 'FSSAI & Codex Major Food Allergens & Label Safety',
    source: 'FSSAI Labelling & Display Regulations / Codex Alimentarius',
    sourceName: 'FSSAI & Codex',
    sourceUrl: 'https://www.fssai.gov.in/',
    evidenceTier: 'tier_1_guideline',
    publicationDate: '2022',
    category: 'allergens',
    language: 'en',
    version: 1,
    content: `Major food allergens requiring clear declaration include cereals containing gluten (wheat, barley, rye), milk and dairy (whey, casein, lactose), soybeans (soy lecithin, soy protein), peanuts, tree nuts (hazelnuts, almonds, cashews), eggs, fish, and crustacean shellfish. Allergen safety cannot be inferred when an ingredient list is missing, truncated, or unverified; cross-contamination ("may contain") warnings must be checked directly on physical packaging.`,
  },
  {
    documentId: 'nova-processing-classification',
    title: 'NOVA Food Processing & Ultra-Processed Food Guide',
    source: 'FAO / NOVA Classification System',
    sourceName: 'FAO / NOVA',
    evidenceTier: 'tier_1_guideline',
    publicationDate: '2019',
    category: 'food_processing',
    language: 'en',
    version: 2,
    content: `NOVA Group 1 includes unprocessed or minimally processed foods like fresh fruits, vegetables, eggs, milk, grains, and pulses. NOVA Group 3 covers processed foods with simple culinary ingredients such as salt, oil, or sugar. NOVA Group 4 represents ultra-processed foods made with industrial formulations, emulsifiers, artificial sweeteners, hydrogenated oils, and flavor enhancers. Regular high intake of NOVA 4 foods is associated with higher calorie density, faster eating rates, lower satiety, and increased cardiometabolic risk.`,
  },
  {
    documentId: 'ifct-indian-whole-foods-2017',
    title: 'IFCT 2017 Indian Whole Foods & Hostel Protein Options',
    source: 'IFCT 2017 (ICMR-NIN Indian Food Composition Tables)',
    sourceName: 'IFCT 2017 / ICMR-NIN',
    evidenceTier: 'tier_1_guideline',
    publicationDate: '2017',
    category: 'indian_nutrition',
    language: 'en',
    version: 2,
    content: `IFCT 2017 provides composition data for 542 Indian foods. Practical, affordable Indian protein sources include paneer (~18g protein per 100g), boiled eggs (~6g per egg), soya chunks (~52g per 100g dry), roasted chana (~19g per 100g), sprouted moong, and dahi/curd. Whole millets such as ragi (rich in calcium), jowar, and bajra offer higher fiber and micronutrients than polished white rice.`,
  },
  {
    documentId: 'who-fssai-food-safety-limits',
    title: 'WHO Sodium Limits & FSSAI Trans-Fat / Oil Reuse Safety',
    source: 'WHO & FSSAI Food Safety Guidelines',
    sourceName: 'WHO & FSSAI',
    sourceUrl: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet',
    evidenceTier: 'tier_1_guideline',
    publicationDate: '2023',
    category: 'food_safety',
    language: 'en',
    version: 1,
    content: `The WHO recommends keeping sodium intake below 2,000mg per day (under 5g salt) to lower blood pressure and cardiovascular risk; packaged foods above 600mg sodium per 100g are considered high sodium. FSSAI caps industrial trans fats in oils and foods at 2% because trans fats raise LDL and lower HDL cholesterol. Repeatedly reheating cooking oil at high temperatures generates polar compounds and aldehydes and should be avoided.`,
  },
  {
    documentId: 'who-sugar-dietary-requirements',
    title: 'WHO Free Sugars & Goal-Specific Dietary Requirements',
    source: 'World Health Organization (WHO) Healthy Diet Guidelines',
    sourceName: 'WHO',
    sourceUrl: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet',
    evidenceTier: 'tier_1_guideline',
    publicationDate: '2023',
    category: 'dietary_requirements',
    language: 'en',
    version: 2,
    content: `The WHO recommends limiting free sugars to less than 10% of total daily energy intake, with a conditional recommendation below 5% (roughly 25g or 6 teaspoons per day) for additional health benefits. Packaged foods exceeding 22.5g sugar per 100g are considered very high in sugar. For weight management and glycemic control, prioritizing protein, fiber (25–35g/day), and minimally processed meals supports steady energy without restrictive extremes.`,
  },
];

declare global {
  var vidaRagSeeded: boolean | undefined;
  var vidaRagSeedPromise: Promise<void> | undefined;
}

/**
 * Ensures the default nutrition corpus is ingested and up-to-date.
 * Uses a global singleton promise to prevent duplicate concurrent seeding and
 * skips embedding completely when all corpus versions are already persisted.
 */
export async function ensureNutritionKnowledgeSeeded(): Promise<void> {
  if (global.vidaRagSeeded) return;
  if (global.vidaRagSeedPromise) {
    return global.vidaRagSeedPromise;
  }

  global.vidaRagSeedPromise = (async () => {
    try {
      await connectDB();

      const existingDocs = await NutritionKnowledge.find(
        { 'metadata.documentId': { $in: DEFAULT_NUTRITION_CORPUS.map((d) => d.documentId) } },
        { 'metadata.documentId': 1, 'metadata.version': 1 }
      ).lean();

      const existingVersionMap = new Map<string, number>();
      for (const d of existingDocs) {
        const id = d.metadata?.documentId;
        const ver = d.metadata?.version ?? 1;
        if (id) {
          existingVersionMap.set(id, Math.max(existingVersionMap.get(id) ?? 0, ver));
        }
      }

      const staleOrMissing = DEFAULT_NUTRITION_CORPUS.filter(
        (doc) => (existingVersionMap.get(doc.documentId) ?? 0) < (doc.version ?? 1)
      );

      for (const doc of staleOrMissing) {
        await ingestNutritionDocument(doc);
      }

      global.vidaRagSeeded = true;
    } finally {
      global.vidaRagSeedPromise = undefined;
    }
  })();

  return global.vidaRagSeedPromise;
}
