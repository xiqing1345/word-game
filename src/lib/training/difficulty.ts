import type { DifficultyLevel, WordStatus } from "@/lib/training/types";

export const DIFFICULTY_ORDER: DifficultyLevel[] = [
  "easy",
  "normal",
  "hard",
  "very_hard",
];

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  easy: "Easy",
  normal: "Normal",
  hard: "Hard",
  very_hard: "Very Hard",
};

export interface PerformanceEntry {
  status: WordStatus;
  timestamp: number;
}

export interface DifficultyDecision {
  next: DifficultyLevel;
  changed: boolean;
  reason: string;
}

function clampDifficulty(level: DifficultyLevel, delta: -1 | 1): DifficultyLevel {
  const idx = DIFFICULTY_ORDER.indexOf(level);
  const next = Math.max(0, Math.min(DIFFICULTY_ORDER.length - 1, idx + delta));
  return DIFFICULTY_ORDER[next];
}

export function getDifficultyMinLength(level: DifficultyLevel): number {
  if (level === "easy") return 2;
  if (level === "normal") return 3;
  if (level === "hard") return 4;
  return 5;
}

export function shouldRequireDictionary(level: DifficultyLevel): boolean {
  return level === "very_hard";
}

export function getDifficultyRequirements(level: DifficultyLevel): string[] {
  const minLen = getDifficultyMinLength(level);
  const requireDictionary = shouldRequireDictionary(level);

  return [
    `Use letters only (a-z).`,
    `Minimum word length: ${minLen}.`,
    `No duplicate words.`,
    requireDictionary
      ? "Dictionary match is required in this level."
      : "Unknown but plausible words may be marked as needs review.",
  ];
}

export function decideDifficulty(
  current: DifficultyLevel,
  entries: PerformanceEntry[]
): DifficultyDecision {
  if (entries.length < 4) {
    return { next: current, changed: false, reason: "insufficient_data" };
  }

  const window = entries.slice(-6);
  const accepted = window.filter((e) => e.status === "accepted").length;
  const rejected = window.filter((e) => e.status === "rejected").length;
  const score = (accepted - rejected) / window.length;

  const deltas = window
    .map((e, i) => (i === 0 ? e.timestamp : e.timestamp - window[i - 1].timestamp))
    .filter((d) => d > 0);
  const avgDelta = deltas.length > 0
    ? deltas.reduce((a, b) => a + b, 0) / deltas.length
    : 5000;

  if (score >= 0.55 && avgDelta <= 4500) {
    const next = clampDifficulty(current, 1);
    return { next, changed: next !== current, reason: "good_streak" };
  }

  if (score <= -0.2 || avgDelta >= 9000) {
    const next = clampDifficulty(current, -1);
    return { next, changed: next !== current, reason: "struggling" };
  }

  return { next: current, changed: false, reason: "stable" };
}
