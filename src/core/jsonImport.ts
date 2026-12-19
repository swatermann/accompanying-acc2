/**
 * Tolerant AI JSON extractor and clipboard helper shared across all v2 modules.
 * Handles Markdown code fences, conversational preambles/postscripts, and smart quotes.
 */

export interface JsonExtractResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export function extractJsonFromAiOutput<T = unknown>(rawInput: string): JsonExtractResult<T> {
  const raw = (rawInput || '').trim();
  if (!raw) {
    return { ok: false, error: 'EMPTY' };
  }

  const candidates: string[] = [];

  // 1. Prefer fenced code block if present anywhere in the AI reply
  const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    candidates.push(fenceMatch[1].trim());
  }

  // 2. Strip outer fences if user copied partial fence
  candidates.push(
    raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim()
  );

  // 3. Extract outermost {...} or [...] slice if AI added prose before/after
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(raw.slice(firstBrace, lastBrace + 1).trim());
  }

  const firstBracket = raw.indexOf('[');
  const lastBracket = raw.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    candidates.push(raw.slice(firstBracket, lastBracket + 1).trim());
  }

  let lastError = 'Invalid JSON';
  const seen = new Set<string>();
  for (const candidate of candidates) {
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    try {
      const parsed = JSON.parse(candidate) as T;
      if (parsed !== null && typeof parsed === 'object') {
        return { ok: true, data: parsed };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Invalid JSON';
    }
  }

  return { ok: false, error: lastError };
}

export async function readClipboardText(): Promise<string | null> {
  if (!navigator.clipboard?.readText) return null;
  try {
    const text = await navigator.clipboard.readText();
    return text || '';
  } catch {
    return null;
  }
}
