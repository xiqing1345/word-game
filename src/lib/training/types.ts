export type GameType =
  | "fluency"
  | "word_chain"
  | "category"
  | "pattern_memory"
  | "task_switch"
  | "single_rule_classification"
  | "delayed_recognition_memory"
  | "image_matching"
  | "single_step_classification";

export type WordStatus = "accepted" | "rejected" | "needs_review";

export type DifficultyLevel = "easy" | "normal" | "hard" | "very_hard";

export interface WordValidationResult {
  input: string;
  normalized: string;
  timestamp: number;
  ruleValid: boolean;
  duplicate: boolean;
  inDictionary: boolean;
  status: WordStatus;
  reason: string;
  aiReviewStatus?: "pending" | "approved" | "rejected" | "error";
  aiConfidence?: number;
  aiReason?: string;
}

export interface Metrics {
  totalWords: number;
  validWords: number;
  invalidWords: number;
  duplicates: number;
  avgResponseTime: number;
  longestChain: number;
}

export interface TrainingSessionPayload {
  gameType: GameType;
  duration: number;
  sessionId?: string;
  words: unknown[];
  config: Record<string, string>;
  metrics: Metrics;
}

export interface ValidationContext {
  gameType: GameType;
  requiredLetter?: string;
  category?: string;
  previousWord?: string;
  difficulty: DifficultyLevel;
  usedWords: Set<string>;
  basicDictionary: Set<string>;
  extendedDictionary: Set<string>;
}

// ── Category game ──────────────────────────────────────────────

export type CategoryReason =
  | "invalid_format"
  | "too_short"
  | "duplicate_word"
  | "wrong_category"
  | "unknown_word"
  | "unknown_category_membership"
  | "unlikely_word_form";

export interface CategoryValidationResult {
  input: string;
  normalized: string;
  canonical: string;
  timestamp: number;
  selectedCategory: string;
  duplicate: boolean;
  inBasic: boolean;
  inExtended: boolean;
  inCategoryLexicon: boolean;
  matchedCategory: boolean;
  knownCategories: string[];
  status: "accepted" | "rejected" | "needs_review";
  reason?: CategoryReason;
  aiReviewStatus?: "pending" | "approved" | "rejected" | "error";
  aiConfidence?: number;
  aiReason?: string;
}

export interface CategoryValidationContext {
  selectedCategory: string;
  difficulty: DifficultyLevel;
  usedWords: Set<string>;
  basicDictionary: Set<string>;
  extendedDictionary: Set<string>;
  wordToCategories: Map<string, string[]>;
  aliases: Map<string, string>;
}
