/**
 * Free, keyless PubChem PUG REST lookup for chemical/additive/ingredient metadata.
 */

export interface PubChemIngredientInfo {
  name: string;
  cid: number;
  molecularFormula?: string;
  description?: string;
  sourceUrl: string;
}

export async function fetchPubChemIngredientSummary(
  ingredientName: string
): Promise<PubChemIngredientInfo | null> {
  const cleaned = ingredientName
    .replace(/\(.*?\)/g, '')
    .replace(/\d+(\.\d+)?%/g, '')
    .trim();
  if (cleaned.length < 3 || cleaned.length > 80) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);

  try {
    const propUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
      cleaned
    )}/property/MolecularFormula/JSON`;
    const propRes = await fetch(propUrl, { signal: controller.signal });
    if (!propRes.ok) return null;

    const propJson = (await propRes.json()) as {
      PropertyTable?: {
        Properties?: Array<{ CID: number; MolecularFormula?: string }>;
      };
    };
    const first = propJson.PropertyTable?.Properties?.[0];
    if (!first?.CID) return null;

    let description: string | undefined;
    try {
      const descUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${first.CID}/description/JSON`;
      const descRes = await fetch(descUrl, { signal: controller.signal });
      if (descRes.ok) {
        const descJson = (await descRes.json()) as {
          InformationList?: {
            Information?: Array<{ Description?: string }>;
          };
        };
        const found = descJson.InformationList?.Information?.find((i) => i.Description);
        if (found?.Description) {
          description = found.Description.slice(0, 320);
        }
      }
    } catch {
      // Description is optional; CID & formula already succeeded
    }

    return {
      name: cleaned,
      cid: first.CID,
      molecularFormula: first.MolecularFormula,
      description,
      sourceUrl: `https://pubchem.ncbi.nlm.nih.gov/compound/${first.CID}`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
