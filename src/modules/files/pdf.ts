import { inflateSync } from 'zlib';

function decodePdfLiteralString(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\([0-7]{1,3})/g, (_, oct: string) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextOperators(source: string): string[] {
  const chunks: string[] = [];
  const tjMatches = source.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
  for (const m of tjMatches) {
    const decoded = decodePdfLiteralString(m[1]).trim();
    if (decoded) chunks.push(decoded);
  }

  const tjArrayMatches = source.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
  for (const arr of tjArrayMatches) {
    const parts: string[] = [];
    for (const inner of arr[1].matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g)) {
      parts.push(decodePdfLiteralString(inner[1]));
    }
    const joined = parts.join('').trim();
    if (joined) chunks.push(joined);
  }
  return chunks;
}

/**
 * Extracts text from digital PDF buffers (supports uncompressed operators and FlateDecode streams).
 */
export function extractTextFromPdfBuffer(buffer: Buffer): string {
  const header = buffer.subarray(0, 8).toString('latin1');
  if (!header.startsWith('%PDF-')) {
    throw new Error('Buffer is not a valid PDF document');
  }

  const latin1 = buffer.toString('latin1');
  const collected: string[] = [...extractTextOperators(latin1)];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(latin1)) !== null) {
    const rawStream = Buffer.from(match[1], 'latin1');
    try {
      const inflated = inflateSync(rawStream).toString('latin1');
      collected.push(...extractTextOperators(inflated));
    } catch {
      // Not FlateDecode or non-deflate image/font stream; skip safely
    }
  }

  return collected
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
