import { jsonOk } from '@/lib/api-response';

export async function GET() {
  return jsonOk({
    service: 'vida-ai-api',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
}
