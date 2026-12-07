const WORD_TO_NUMBER: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

export function extractTopN(text: string, fallback: number): number {
  const digitMatch = text.match(/top\s+(\d+)/i);
  if (digitMatch) return Number(digitMatch[1]);

  const wordMatch = text.match(
    /top\s+(one|two|three|four|five|six|seven|eight|nine|ten)/i,
  );
  if (wordMatch) return WORD_TO_NUMBER[wordMatch[1]!.toLowerCase()] ?? fallback;

  return fallback;
}

export function extractMonthsBack(text: string, fallback: number): number {
  const match = text.match(/last\s+(\d+)\s+months?/i);
  if (match) return Number(match[1]);
  return fallback;
}

export type SegmentFilter = "retail" | "SME" | undefined;

export function extractSegmentFilter(text: string): SegmentFilter {
  const lower = text.toLowerCase();
  const hasRetail = /\bretail\b/.test(lower);
  const hasSme = /\b(sme|small\s*(and|&)?\s*medium|small business(es)?)\b/.test(lower);
  if (hasRetail && !hasSme) return "retail";
  if (hasSme && !hasRetail) return "SME";
  return undefined;
}
