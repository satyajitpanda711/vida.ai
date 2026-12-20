import { NextRequest } from 'next/server';
import * as XLSX from 'xlsx';
import { requireAuthUser } from '@/lib/auth';
import { parseMessMenuWithGroq } from '@/lib/groq';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    await requireAuthUser(req);

    const contentType = req.headers.get('content-type') || '';
    let rawText = '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      const textField = formData.get('rawText');

      if (typeof textField === 'string' && textField.trim()) {
        rawText = textField.trim();
      } else if (file instanceof File) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const fileName = file.name.toLowerCase();

        if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls') || fileName.endsWith('.csv')) {
          const workbook = XLSX.read(buffer, { type: 'buffer' });
          const sheetsText = workbook.SheetNames.map((sheetName) => {
            const sheet = workbook.Sheets[sheetName];
            return `Sheet: ${sheetName}\n${XLSX.utils.sheet_to_csv(sheet)}`;
          });
          rawText = sheetsText.join('\n\n');
        } else if (fileName.endsWith('.pdf')) {
          const pdfModule = (await import('pdf-parse')) as unknown as {
            default?: (buf: Buffer) => Promise<{ text: string }>;
            PDFParse?: new (opts: { data: Uint8Array }) => {
              getText: () => Promise<{ text: string }>;
            };
          };
          if (typeof pdfModule.default === 'function') {
            const parsedPdf = await pdfModule.default(buffer);
            rawText = parsedPdf.text;
          } else if (pdfModule.PDFParse) {
            const parser = new pdfModule.PDFParse({ data: new Uint8Array(buffer) });
            const parsedPdf = await parser.getText();
            rawText = parsedPdf.text;
          }
        } else {
          rawText = buffer.toString('utf8');
        }
      }
    } else {
      const body = (await req.json()) as { rawText?: string };
      rawText = body.rawText?.trim() ?? '';
    }

    if (rawText.trim().length < 15) {
      return jsonError(
        'Could not extract enough menu text. Upload a PDF/Excel/CSV or paste the menu text.',
        400
      );
    }

    const extracted = await parseMessMenuWithGroq(rawText);
    return jsonOk({ extracted, rawTextPreview: rawText.slice(0, 500) });
  } catch (error) {
    return handleApiError(error);
  }
}
