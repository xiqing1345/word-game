import type {
  CategoryValidationContext,
  CategoryValidationResult,
  CategoryReason,
} from "./types";
import { getDifficultyMinLength, shouldRequireDictionary } from "./difficulty";

/** Letters that strongly indicate a real English word */
const VOWELS = /[aeiouy]/;
/** Four-or-more consecutive identical characters */
const REPEAT_CHARS = /(.)\1{3,}/;
/** Valid word format: only a-z, length >= 2 */
const WORD_RE = /^[a-z]{2,}$/;

function isSuspicious(word: string): boolean {
  if (word.length >= 3 && !VOWELS.test(word)) return true;
  if (REPEAT_CHARS.test(word)) return true;
  return false;
}

export function validateCategoryWord(
  input: string,
  timestamp: number,
  context: CategoryValidationContext
): CategoryValidationResult {
  const {
    selectedCategory,
    usedWords,
    basicDictionary,
    extendedDictionary,
    wordToCategories,
    aliases,
  } = context;
  const minLength = getDifficultyMinLength(context.difficulty);

  // ── Step 1: Normalize ───────────────────────────────────────
  const normalized = input.trim().toLowerCase();

  const base: Omit<
    CategoryValidationResult,
    "status" | "reason" | "inBasic" | "inExtended" | "inCategoryLexicon" | "matchedCategory" | "knownCategories" | "canonical" | "duplicate"
  > = {
    input,
    normalized,
    timestamp,
    selectedCategory,
  };

  // ── Step 2: Format check ────────────────────────────────────
  if (!normalized) {
    return {
      ...base,
      canonical: normalized,
      duplicate: false,
      inBasic: false,
      inExtended: false,
      inCategoryLexicon: false,
      matchedCategory: false,
      knownCategories: [],
      status: "rejected",
      reason: "invalid_format",
    };
  }

  if (normalized.length < minLength) {
    return {
      ...base,
      canonical: normalized,
      duplicate: false,
      inBasic: false,
      inExtended: false,
      inCategoryLexicon: false,
      matchedCategory: false,
      knownCategories: [],
      status: "rejected",
      reason: "too_short",
    };
  }

  if (!WORD_RE.test(normalized)) {
    return {
      ...base,
      canonical: normalized,
      duplicate: false,
      inBasic: false,
      inExtended: false,
      inCategoryLexicon: false,
      matchedCategory: false,
      knownCategories: [],
      status: "rejected",
      reason: "invalid_format",
    };
  }

  // ── Step 2b: Suspicious pattern check ───────────────────────
  if (isSuspicious(normalized)) {
    return {
      ...base,
      canonical: normalized,
      duplicate: false,
      inBasic: false,
      inExtended: false,
      inCategoryLexicon: false,
      matchedCategory: false,
      knownCategories: [],
      status: "rejected",
      reason: "unlikely_word_form",
    };
  }

  // ── Step 3: Duplicate check ─────────────────────────────────
  const duplicate = usedWords.has(normalized);
  if (duplicate) {
    // Still resolve alias and lookup for informational fields
    const can = aliases.get(normalized) ?? normalized;
    const knownCategories = wordToCategories.get(can) ?? [];
    return {
      ...base,
      canonical: can,
      duplicate: true,
      inBasic: basicDictionary.has(can),
      inExtended: extendedDictionary.has(can),
      inCategoryLexicon: knownCategories.length > 0,
      matchedCategory: knownCategories.includes(selectedCategory),
      knownCategories,
      status: "rejected",
      reason: "duplicate_word",
    };
  }

  // ── Step 4: Alias resolution ─────────────────────────────────
  const canonical = aliases.get(normalized) ?? normalized;

  // ── Step 5: Dictionary existence ─────────────────────────────
  const inBasic = basicDictionary.has(canonical);
  const inExtended = extendedDictionary.has(canonical);

  // ── Step 6: Category membership ──────────────────────────────
  const knownCategories = wordToCategories.get(canonical) ?? [];
  const inCategoryLexicon = knownCategories.length > 0;
  const matchedCategory = knownCategories.includes(selectedCategory);

  const result: Omit<CategoryValidationResult, "status" | "reason"> = {
    input,
    normalized,
    canonical,
    timestamp,
    selectedCategory,
    duplicate: false,
    inBasic,
    inExtended,
    inCategoryLexicon,
    matchedCategory,
    knownCategories,
  };

  // ── Step 7: Decision ─────────────────────────────────────────
  // Case A: in lexicon AND matches requested category
  if (matchedCategory) {
    return { ...result, status: "accepted" };
  }

  // Case B: in lexicon but wrong category
  if (inCategoryLexicon) {
    return { ...result, status: "rejected", reason: "wrong_category" };
  }

  // Case C: not in category lexicon but exists in a general dictionary
  if (inBasic || inExtended) {
    if (shouldRequireDictionary(context.difficulty)) {
      return {
        ...result,
        status: "needs_review",
        reason: "unknown_category_membership",
      };
    }

    return {
      ...result,
      status: "needs_review",
      reason: "unknown_category_membership",
    };
  }

  // Case D: not in any dictionary — decide based on plausibility
  // A word with vowels and no suspicious patterns may still be real
  const seemsPlausible = VOWELS.test(canonical) && canonical.length >= 3;

  if (shouldRequireDictionary(context.difficulty)) {
    return { ...result, status: "rejected", reason: "unlikely_word_form" };
  }

  const reason: CategoryReason = seemsPlausible
    ? "unknown_category_membership"
    : "unlikely_word_form";
  const status = seemsPlausible ? "needs_review" : "rejected";

  return { ...result, status, reason };
}
