import type { RecipeSourceType } from '@/lib/schemas/recipe';

export interface ExtractedSourceContent {
  sourceType: RecipeSourceType;
  sourceUrl: string | null;
  imageUrl: string | null;
  pageTitle: string | null;
  rawText: string;
  structuredJsonLd: Record<string, unknown> | null;
  isVideoSource: boolean;
}

function extractYouTubeThumbnail(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/i
  );
  return match?.[1] ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : null;
}

function extractYouTubeShortDescription(html: string): string | null {
  const match = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
  if (!match?.[1]) return null;
  try {
    const parsed = JSON.parse(`"${match[1]}"`) as string;
    return parsed.trim() || null;
  } catch {
    return null;
  }
}

function extractOgImage(html: string): string | null {
  const match =
    html.match(
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["'][^>]*>/i
    ) ||
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["'][^>]*>/i
    );
  return match?.[1]?.replace(/&amp;/g, '&').trim() || null;
}

function extractJsonLdImage(jsonLd: Record<string, unknown> | null): string | null {
  if (!jsonLd) return null;
  const img = jsonLd.image;
  if (typeof img === 'string') return img;
  if (Array.isArray(img) && typeof img[0] === 'string') return img[0];
  if (
    typeof img === 'object' &&
    img !== null &&
    typeof (img as { url?: unknown }).url === 'string'
  ) {
    return (img as { url: string }).url;
  }
  return null;
}

export function detectSourceType(
  sourceUrl?: string,
  explicitType?: RecipeSourceType
): RecipeSourceType {
  if (explicitType) return explicitType;
  if (!sourceUrl) return 'text';

  const lower = sourceUrl.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return 'youtube';
  }
  if (lower.includes('instagram.com')) {
    return 'instagram';
  }
  if (lower.includes('tiktok.com')) {
    return 'tiktok';
  }
  if (/\.(mp4|mov|webm|m4a|mp3|wav)(\?|$)/i.test(lower)) {
    return 'video_file';
  }
  return 'url';
}

function extractJsonLdRecipe(html: string): Record<string, unknown> | null {
  const scriptRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const candidates = Array.isArray(parsed)
        ? parsed
        : typeof parsed === 'object' &&
            parsed !== null &&
            Array.isArray((parsed as { '@graph'?: unknown[] })['@graph'])
          ? (parsed as { '@graph': unknown[] })['@graph']
          : [parsed];

      for (const item of candidates) {
        if (typeof item !== 'object' || item === null) continue;
        const typeVal = (item as { '@type'?: unknown })['@type'];
        const types = Array.isArray(typeVal) ? typeVal : [typeVal];
        if (types.some((t) => String(t).toLowerCase() === 'recipe')) {
          return item as Record<string, unknown>;
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return null;
}

function htmlToReadableText(html: string): {
  title: string | null;
  text: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1]?.replace(/\s+/g, ' ').trim() || null;

  const metaDescMatch = html.match(
    /<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i
  );
  const metaDesc = metaDescMatch?.[1]?.trim() || '';

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();

  const combined = [title, metaDesc, cleaned].filter(Boolean).join('\n\n');
  return {
    title,
    text: combined.slice(0, 16000),
  };
}

/**
 * Extracts raw recipe text and optional JSON-LD metadata from a URL or pasted text.
 */
export async function extractRecipeSource(params: {
  sourceUrl?: string;
  rawText?: string;
  sourceType?: RecipeSourceType;
}): Promise<ExtractedSourceContent> {
  const sourceType = detectSourceType(params.sourceUrl, params.sourceType);
  const isVideoSource =
    sourceType === 'youtube' ||
    sourceType === 'instagram' ||
    sourceType === 'tiktok' ||
    sourceType === 'video_file';

  if (params.rawText && !params.sourceUrl) {
    return {
      sourceType,
      sourceUrl: null,
      imageUrl: null,
      pageTitle: null,
      rawText: params.rawText.trim(),
      structuredJsonLd: null,
      isVideoSource,
    };
  }

  const url = params.sourceUrl;
  if (!url) {
    throw new Error('No recipe URL or text provided.');
  }

  const fallbackThumb = extractYouTubeThumbnail(url);

  if (sourceType === 'video_file') {
    return {
      sourceType,
      sourceUrl: url,
      imageUrl: fallbackThumb,
      pageTitle: null,
      rawText: params.rawText?.trim() || '',
      structuredJsonLd: null,
      isVideoSource: true,
    };
  }

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(10000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; VidaAI-RecipeBot/1.0; +https://vida.ai)',
        Accept: 'text/html,application/xhtml+xml,application/json',
      },
    });

    if (!res.ok) {
      if (params.rawText) {
        return {
          sourceType,
          sourceUrl: url,
          imageUrl: fallbackThumb,
          pageTitle: null,
          rawText: params.rawText.trim(),
          structuredJsonLd: null,
          isVideoSource,
        };
      }
      throw new Error(`Failed to fetch recipe URL (HTTP ${res.status}).`);
    }

    const html = await res.text();
    const jsonLd = extractJsonLdRecipe(html);
    const ogImage = extractOgImage(html);
    const ytDescription =
      sourceType === 'youtube' ? extractYouTubeShortDescription(html) : null;
    const { title, text } = htmlToReadableText(html);

    const combinedText = [
      params.rawText?.trim(),
      ytDescription ? `YouTube Video Description:\n${ytDescription}` : null,
      jsonLd ? `JSON-LD Recipe Data:\n${JSON.stringify(jsonLd)}` : null,
      text,
    ]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 18000);

    return {
      sourceType,
      sourceUrl: url,
      imageUrl: fallbackThumb || ogImage || extractJsonLdImage(jsonLd),
      pageTitle: title,
      rawText: combinedText,
      structuredJsonLd: jsonLd,
      isVideoSource,
    };
  } catch (error) {
    if (params.rawText?.trim()) {
      return {
        sourceType,
        sourceUrl: url,
        imageUrl: fallbackThumb,
        pageTitle: null,
        rawText: params.rawText.trim(),
        structuredJsonLd: null,
        isVideoSource,
      };
    }
    throw error instanceof Error
      ? error
      : new Error('Unable to extract content from recipe URL.');
  }
}
