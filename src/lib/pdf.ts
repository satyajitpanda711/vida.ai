/**
 * Lightweight, zero-dependency PDF 1.4 report generator for Vida.ai.
 * Produces a clean, multi-page A4 PDF using standard Helvetica fonts.
 */

export interface NutritionPdfReportInput {
  userName: string;
  periodDays: number;
  activeLoggedDays: number;
  goals: {
    dailyCalorieGoal: number;
    macroGoals: { protein: number; carbs: number; fat: number };
  };
  averageDaily: {
    calories: number;
    protein: number;
    carbs: number;
    sugar: number;
    fat: number;
    fiber: number;
  };
  dailyBreakdown: Array<{
    date: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }>;
  weightLogs: Array<{ loggedAt: string; weightKg: number }>;
  aiInsights?: {
    overallAssessment: string;
    calorieAdherence: string;
    macroBalanceNotes: string[];
    actionableTips: string[];
  } | null;
}

function sanitizePdfText(text: string): string {
  return text
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfString(text: string): string {
  return sanitizePdfText(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars: number): string[] {
  const clean = sanitizePdfText(text);
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildNutritionReportPdf(input: NutritionPdfReportInput): Uint8Array {
  const pageWidth = 595; // A4 pt
  const pageHeight = 842;
  const marginX = 44;
  const bottomLimit = 56;

  const pages: string[][] = [[]];
  let currentPage = 0;
  let y = pageHeight - 48;

  const ensureSpace = (needed: number) => {
    if (y - needed < bottomLimit) {
      pages.push([]);
      currentPage += 1;
      y = pageHeight - 48;
    }
  };

  const addText = (
    text: string,
    x: number,
    size: number,
    bold = false,
    colorRgb: [number, number, number] = [0.07, 0.07, 0.07]
  ) => {
    const font = bold ? 'F2' : 'F1';
    const escaped = escapePdfString(text);
    const [r, g, b] = colorRgb;
    pages[currentPage].push(
      `BT /${font} ${size} Tf ${r} ${g} ${b} rg 1 0 0 1 ${x} ${y} Tm (${escaped}) Tj ET`
    );
  };

  const addRule = (colorRgb: [number, number, number] = [0.83, 0.83, 0.82]) => {
    const [r, g, b] = colorRgb;
    pages[currentPage].push(
      `${r} ${g} ${b} RG 0.75 w ${marginX} ${y} m ${pageWidth - marginX} ${y} l S`
    );
  };

  // Header
  addText('Vida.ai - Nutrition & Insights Report', marginX, 18, true, [0.07, 0.07, 0.07]);
  y -= 18;
  const generatedDate = new Date().toISOString().slice(0, 10);
  addText(
    `User: ${input.userName}   |   Period: Last ${input.periodDays} days (${input.activeLoggedDays} active days)   |   Generated: ${generatedDate}`,
    marginX,
    9.5,
    false,
    [0.43, 0.43, 0.42]
  );
  y -= 12;
  addRule([0.4, 0.46, 0.16]);
  y -= 22;

  // Section 1: Daily Targets vs Average
  addText('1. DAILY TARGETS VS. PERIOD AVERAGE', marginX, 11, true, [0.16, 0.24, 0.09]);
  y -= 16;

  const summaryRows: Array<[string, string, string]> = [
    [
      'Calories',
      `${Math.round(input.averageDaily.calories)} kcal / day`,
      `Goal: ${input.goals.dailyCalorieGoal} kcal`,
    ],
    [
      'Protein',
      `${Math.round(input.averageDaily.protein)} g / day`,
      `Goal: ${input.goals.macroGoals.protein} g`,
    ],
    [
      'Carbohydrates',
      `${Math.round(input.averageDaily.carbs)} g / day`,
      `Goal: ${input.goals.macroGoals.carbs} g`,
    ],
    [
      'Fat',
      `${Math.round(input.averageDaily.fat)} g / day`,
      `Goal: ${input.goals.macroGoals.fat} g`,
    ],
    ['Fiber', `${Math.round(input.averageDaily.fiber)} g / day`, '-'],
    ['Sugar', `${Math.round(input.averageDaily.sugar)} g / day`, '-'],
  ];

  for (const [label, avgVal, goalVal] of summaryRows) {
    ensureSpace(18);
    addText(label, marginX, 10, true);
    addText(avgVal, marginX + 160, 10, false);
    addText(goalVal, marginX + 320, 10, false, [0.43, 0.43, 0.42]);
    y -= 16;
  }

  y -= 8;
  addRule();
  y -= 20;

  // Section 2: Daily Breakdown
  ensureSpace(44);
  addText('2. DAILY INTAKE BREAKDOWN', marginX, 11, true, [0.16, 0.24, 0.09]);
  y -= 16;

  addText('Date', marginX, 9.5, true, [0.43, 0.43, 0.42]);
  addText('Calories', marginX + 130, 9.5, true, [0.43, 0.43, 0.42]);
  addText('Protein', marginX + 230, 9.5, true, [0.43, 0.43, 0.42]);
  addText('Carbs', marginX + 320, 9.5, true, [0.43, 0.43, 0.42]);
  addText('Fat', marginX + 410, 9.5, true, [0.43, 0.43, 0.42]);
  y -= 14;

  if (input.dailyBreakdown.length === 0) {
    addText('No logged meals in this period.', marginX, 10, false, [0.43, 0.43, 0.42]);
    y -= 16;
  } else {
    for (const day of input.dailyBreakdown) {
      ensureSpace(16);
      addText(day.date, marginX, 9.5, false);
      addText(`${Math.round(day.calories)} kcal`, marginX + 130, 9.5, false);
      addText(`${Math.round(day.protein)} g`, marginX + 230, 9.5, false);
      addText(`${Math.round(day.carbs)} g`, marginX + 320, 9.5, false);
      addText(`${Math.round(day.fat)} g`, marginX + 410, 9.5, false);
      y -= 15;
    }
  }

  // Section 3: Weight Logs (if present)
  if (input.weightLogs.length > 0) {
    y -= 8;
    ensureSpace(40);
    addRule();
    y -= 20;
    addText('3. WEIGHT PROGRESS', marginX, 11, true, [0.16, 0.24, 0.09]);
    y -= 16;
    for (const w of input.weightLogs.slice(-10)) {
      ensureSpace(16);
      addText(w.loggedAt.slice(0, 10), marginX, 9.5, false);
      addText(`${w.weightKg} kg`, marginX + 130, 9.5, true);
      y -= 15;
    }
  }

  // Section 4: AI Insights (if present)
  if (input.aiInsights) {
    y -= 8;
    ensureSpace(50);
    addRule();
    y -= 20;
    addText('4. PERSONALIZED NUTRITION INSIGHTS', marginX, 11, true, [0.16, 0.24, 0.09]);
    y -= 16;

    for (const line of wrapLine(input.aiInsights.overallAssessment, 88)) {
      ensureSpace(15);
      addText(line, marginX, 10, false);
      y -= 14;
    }

    if (input.aiInsights.macroBalanceNotes.length > 0) {
      y -= 6;
      ensureSpace(20);
      addText('Macro Balance Notes:', marginX, 10, true);
      y -= 14;
      for (const note of input.aiInsights.macroBalanceNotes) {
        for (const line of wrapLine(`- ${note}`, 86)) {
          ensureSpace(15);
          addText(line, marginX + 8, 9.5, false, [0.25, 0.25, 0.25]);
          y -= 13;
        }
      }
    }

    if (input.aiInsights.actionableTips.length > 0) {
      y -= 6;
      ensureSpace(20);
      addText('Actionable Next Steps:', marginX, 10, true);
      y -= 14;
      for (const tip of input.aiInsights.actionableTips) {
        for (const line of wrapLine(`- ${tip}`, 86)) {
          ensureSpace(15);
          addText(line, marginX + 8, 9.5, false, [0.25, 0.25, 0.25]);
          y -= 13;
        }
      }
    }
  }

  // Assemble PDF objects
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
  const pageObjIds: number[] = [];
  let nextObjId = 5;

  for (let i = 0; i < pages.length; i++) {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjIds.push(pageId);
    const stream = pages[i].join('\n');
    const streamBytes = new TextEncoder().encode(stream).length;
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
      `${contentId} 0 obj\n<< /Length ${streamBytes} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  const fixedObjects = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`,
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`,
  ];

  const allObjects = [...fixedObjects, ...objects];
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const header = encoder.encode('%PDF-1.4\n');
  chunks.push(header);

  let offset = header.length;
  const offsets: number[] = [0];

  for (const obj of allObjects) {
    offsets.push(offset);
    const bytes = encoder.encode(obj);
    chunks.push(bytes);
    offset += bytes.length;
  }

  const xrefStart = offset;
  const xrefLines = [
    `xref\n0 ${allObjects.length + 1}\n`,
    '0000000000 65535 f \n',
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${allObjects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`,
  ];
  chunks.push(encoder.encode(xrefLines.join('')));

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
