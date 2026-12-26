import { NextRequest } from 'next/server';
import { jsonOk } from '@/lib/api-response';
import { warmUpRag } from '@/lib/rag/retrieve';

export async function GET(req: NextRequest) {
  const warmup = req.nextUrl.searchParams.get('warmup') === '1';
  if (warmup) {
    const rag = await warmUpRag();
    return jsonOk({
      service: 'vida-ai-api',
      status: 'healthy',
      ragWarmed: true,
      ragWarmupMs: rag.durationMs,
      timestamp: new Date().toISOString(),
    });
  }

  return jsonOk({
    service: 'vida-ai-api',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
}
