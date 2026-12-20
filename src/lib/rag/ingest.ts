import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { connectDB } from '@/lib/mongodb';
import { NutritionKnowledge } from '@/models/NutritionKnowledge';
import { embedPassage } from '@/lib/rag/embeddings';

export interface KnowledgeDocumentInput {
  documentId: string;
  title: string;
  source: string;
  category: string;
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
 * and upserts versioned chunks into the `nutrition_knowledge` MongoDB collection.
 */
export async function ingestNutritionDocument(
  doc: KnowledgeDocumentInput
): Promise<{ documentId: string; chunksInserted: number }> {
  await connectDB();

  const cleaned = cleanDocumentText(doc.content);
  const chunks = await splitter.splitText(cleaned);

  // Remove stale chunks for this documentId before inserting updated version
  await NutritionKnowledge.deleteMany({ 'metadata.documentId': doc.documentId });

  const docsToInsert = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunkText = chunks[i].trim();
    if (!chunkText) continue;
    const embedding = await embedPassage(chunkText);
    docsToInsert.push({
      content: chunkText,
      metadata: {
        documentId: doc.documentId,
        title: doc.title,
        source: doc.source,
        category: doc.category,
        language: doc.language ?? 'en',
        version: doc.version ?? 1,
        chunkIndex: i,
      },
      embedding,
    });
  }

  if (docsToInsert.length > 0) {
    await NutritionKnowledge.insertMany(docsToInsert);
  }

  return {
    documentId: doc.documentId,
    chunksInserted: docsToInsert.length,
  };
}

export const DEFAULT_NUTRITION_CORPUS: KnowledgeDocumentInput[] = [
  {
    documentId: 'icmr-nin-protein-india-2024',
    title: 'ICMR-NIN Indian Protein & Vegetarian Pairing Guidelines',
    source: 'ICMR-NIN Dietary Guidelines for Indians',
    category: 'protein',
    language: 'en',
    version: 1,
    content: `Adults need roughly 0.83g of protein per kg body weight for maintenance, while strength-training and fat-loss individuals benefit from 1.4g to 1.8g per kg body weight to preserve lean muscle mass. In Indian vegetarian diets, cereal-pulse combinations such as dal with roti or rice, rajma chawal, or khichdi improve amino acid completeness. Budget-friendly high-protein Indian options include boiled eggs (6g protein each), paneer (18g per 100g), soya chunks (52g per 100g dry), roasted chana (19g per 100g), curd/dahi, and sprouted moong.`,
  },
  {
    documentId: 'who-sugar-sodium-thresholds',
    title: 'WHO Free Sugars & Sodium Intake Thresholds',
    source: 'World Health Organization (WHO)',
    category: 'guidelines',
    language: 'en',
    version: 1,
    content: `The WHO recommends limiting free sugars to less than 10% of total daily energy intake, with a conditional recommendation below 5% (roughly 25g or 6 teaspoons per day) for additional health benefits. Packaged foods exceeding 22.5g sugar per 100g are considered very high in sugar. For sodium, adults should consume less than 2,000mg sodium per day (under 5g salt) to reduce hypertension and cardiovascular risk; packaged items above 600mg sodium per 100g are classified as high sodium.`,
  },
  {
    documentId: 'nova-processing-classification',
    title: 'NOVA Food Processing & Additive Risk Guide',
    source: 'FAO / NOVA Classification System',
    category: 'processing',
    language: 'en',
    version: 1,
    content: `NOVA Group 1 includes unprocessed or minimally processed foods like fresh fruits, vegetables, eggs, milk, grains, and pulses. NOVA Group 3 covers processed foods with simple culinary ingredients. NOVA Group 4 represents ultra-processed foods made with industrial formulations, emulsifiers, artificial sweeteners, hydrogenated oils, and flavor enhancers. Regular high intake of NOVA 4 foods is associated with higher calorie density, lower satiety, and metabolic risk.`,
  },
  {
    documentId: 'fiber-glycemic-satiety',
    title: 'Dietary Fiber, Satiety & Blood Sugar Control',
    source: 'Clinical Nutrition Evidence Summary',
    category: 'carbs_fiber',
    language: 'en',
    version: 1,
    content: `Adults should aim for 25g to 38g of dietary fiber daily. Foods containing at least 6g fiber per 100g are high-fiber sources, while 3g per 100g is a good source. Pairing refined carbohydrates with fiber, protein, or healthy fats slows gastric emptying and blunts post-meal blood glucose spikes. In Indian meals, adding a katori of salad, flaxseeds, whole millets (ragi, jowar, bajra), or whole legumes significantly improves glycemic response and satiety during fat loss.`,
  },
  {
    documentId: 'hostel-budget-protein-hacks',
    title: 'Hostel & Mess Budget Protein Optimization',
    source: 'VIDA AI Indian Campus Nutrition Guide',
    category: 'hostel_mess',
    language: 'en',
    version: 1,
    content: `Hostel mess meals are often carbohydrate-heavy (rice, roti, potato) and lower in protein, typically providing 12g to 18g protein per meal. Practical, zero-cooking add-ons under 30 INR include 2 boiled eggs (+12g protein), 200g plain curd/dahi (+7g protein), 50g roasted chana (+10g protein), 100g raw paneer cubes (+18g protein), or 1 scoop whey protein (+24g protein). Limiting deep-fried mess sides like puri, samosa, or excess potato fry while taking an extra serving of dal or rajma keeps calories controlled.`,
  },
];

/**
 * Seeds the default nutrition knowledge base if `nutrition_knowledge` is empty.
 */
export async function ensureNutritionKnowledgeSeeded(): Promise<number> {
  await connectDB();
  const count = await NutritionKnowledge.countDocuments();
  if (count > 0) return count;

  let total = 0;
  for (const doc of DEFAULT_NUTRITION_CORPUS) {
    const res = await ingestNutritionDocument(doc);
    total += res.chunksInserted;
  }
  return total;
}
