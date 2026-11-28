export interface ParsedReceipt {
  merchant: string;
  amountCents: number | null;
  suggestedCategory: string;
  dateText: string | null;
  description: string;
}

const CATEGORY_HINTS: Array<{ category: string; keywords: string[] }> = [
  {
    category: 'Groceries',
    keywords: ['market', 'grocery', 'supermarket', 'trader', 'whole foods', 'aldi'],
  },
  { category: 'Dining', keywords: ['cafe', 'coffee', 'restaurant', 'bistro', 'pizza', 'grill'] },
  {
    category: 'Transport',
    keywords: ['uber', 'lyft', 'fuel', 'shell', 'transit', 'airline', 'parking'],
  },
  {
    category: 'Utilities',
    keywords: ['electric', 'water', 'internet', 'fiber', 'mobile', 'telecom'],
  },
  { category: 'Software', keywords: ['github', 'vercel', 'openai', 'anthropic', 'cloud', 'aws'] },
];

/**
 * Deterministically parses merchant, total amount, date, and category from receipt OCR/plain text.
 */
export function parseReceiptText(rawText: string): ParsedReceipt {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const merchant = (lines[0] ?? 'Unknown Merchant').slice(0, 120);

  let amountCents: number | null = null;
  const totalRegex = /(?:total|amount due|balance due|grand total)[^\d$]*\$?\s*(\d{1,7}[.,]\d{2})/i;
  for (let i = lines.length - 1; i >= 0; i--) {
    const match = lines[i].match(totalRegex);
    if (match) {
      const val = Number(match[1].replace(',', '.'));
      if (Number.isFinite(val) && val > 0) {
        amountCents = Math.round(val * 100);
        break;
      }
    }
  }

  if (amountCents === null) {
    let maxVal = 0;
    for (const m of rawText.matchAll(/\$\s*(\d{1,7}\.\d{2})/g)) {
      const val = Number(m[1]);
      if (Number.isFinite(val) && val > maxVal) maxVal = val;
    }
    if (maxVal > 0) amountCents = Math.round(maxVal * 100);
  }

  const dateMatch = rawText.match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/);
  const lower = rawText.toLowerCase();
  let suggestedCategory = 'General';
  for (const hint of CATEGORY_HINTS) {
    if (hint.keywords.some((k) => lower.includes(k))) {
      suggestedCategory = hint.category;
      break;
    }
  }

  return {
    merchant,
    amountCents,
    suggestedCategory,
    dateText: dateMatch ? dateMatch[1] : null,
    description: `Receipt: ${merchant}${dateMatch ? ` (${dateMatch[1]})` : ''}`,
  };
}
