import Groq from 'groq-sdk';
import type { RecipeSourceType } from '@/lib/schemas/recipe';

export interface VideoTranscriptionResult {
  transcript: string | null;
  method: 'override' | 'groq_whisper' | 'unavailable';
  notes?: string;
}

/**
 * Transcribes direct audio/video URLs with Groq Whisper when available.
 * For social/web video pages (YouTube, Instagram, TikTok) without a direct media stream,
 * gracefully returns unavailable so the pipeline falls back to page metadata/description.
 */
export async function transcribeVideoIfNeeded(params: {
  sourceUrl: string | null;
  sourceType: RecipeSourceType;
  transcriptOverride?: string;
}): Promise<VideoTranscriptionResult> {
  if (params.transcriptOverride?.trim()) {
    return {
      transcript: params.transcriptOverride.trim(),
      method: 'override',
    };
  }

  if (!params.sourceUrl || params.sourceType !== 'video_file') {
    return {
      transcript: null,
      method: 'unavailable',
      notes:
        params.sourceType === 'youtube' ||
        params.sourceType === 'instagram' ||
        params.sourceType === 'tiktok'
          ? 'Direct audio stream is not fetched for social video pages; using extracted caption/page text or transcriptOverride.'
          : undefined,
    };
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return {
      transcript: null,
      method: 'unavailable',
      notes: 'GROQ_API_KEY is not configured for audio transcription.',
    };
  }

  try {
    const mediaRes = await fetch(params.sourceUrl, {
      signal: AbortSignal.timeout(15000),
    });
    if (!mediaRes.ok) {
      return {
        transcript: null,
        method: 'unavailable',
        notes: `Media fetch failed with HTTP ${mediaRes.status}.`,
      };
    }

    const contentLength = Number(mediaRes.headers.get('content-length') ?? 0);
    if (contentLength > 24 * 1024 * 1024) {
      return {
        transcript: null,
        method: 'unavailable',
        notes: 'Media file exceeds 24 MB Whisper limit.',
      };
    }

    const arrayBuffer = await mediaRes.arrayBuffer();
    const contentType = mediaRes.headers.get('content-type') || 'audio/mp4';
    const ext = contentType.includes('mp3')
      ? 'mp3'
      : contentType.includes('wav')
        ? 'wav'
        : contentType.includes('webm')
          ? 'webm'
          : 'mp4';

    const file = new File([arrayBuffer], `recipe-audio.${ext}`, {
      type: contentType,
    });

    const groq = new Groq({ apiKey });
    const transcription = await groq.audio.transcriptions.create({
      file,
      model: 'whisper-large-v3-turbo',
    });

    const text =
      typeof transcription === 'string'
        ? String(transcription).trim()
        : (transcription?.text ?? '').trim();

    return {
      transcript: text || null,
      method: text ? 'groq_whisper' : 'unavailable',
    };
  } catch (error) {
    return {
      transcript: null,
      method: 'unavailable',
      notes:
        error instanceof Error
          ? error.message
          : 'Audio transcription failed.',
    };
  }
}
