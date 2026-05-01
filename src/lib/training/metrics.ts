import type { Metrics, WordValidationResult } from "@/lib/training/types";

export function computeMetrics(words: WordValidationResult[]): Metrics {
  const totalWords = words.length;
  const validWords = words.filter((w) => w.status === "accepted").length;
  const invalidWords = words.filter((w) => w.status === "rejected").length;
  const duplicates = words.filter((w) => w.duplicate).length;

  const avgResponseTime =
    totalWords <= 1
      ? totalWords === 1
        ? words[0].timestamp
        : 0
      : Math.round(
          words
            .map((w, i) => (i === 0 ? w.timestamp : w.timestamp - words[i - 1].timestamp))
            .reduce((a, b) => a + b, 0) / totalWords
        );

  let best = 0;
  let current = 0;
  for (const word of words) {
    if (word.status === "accepted") {
      current += 1;
      if (current > best) {
        best = current;
      }
    } else {
      current = 0;
    }
  }

  return {
    totalWords,
    validWords,
    invalidWords,
    duplicates,
    avgResponseTime,
    longestChain: best
  };
}
