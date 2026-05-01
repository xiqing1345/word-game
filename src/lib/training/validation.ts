import type { ValidationContext, WordStatus, WordValidationResult } from "@/lib/training/types";
import { getDifficultyMinLength, shouldRequireDictionary } from "@/lib/training/difficulty";

function isSuspicious(word: string): boolean {
  const hasNoVowel = !/[aeiouy]/.test(word);
  const repeatedChars = /(.)\1{3,}/.test(word);
  return hasNoVowel || repeatedChars;
}

function seemsRealWord(word: string): boolean {
  return /^[a-z]+$/.test(word) && word.length >= 2 && !isSuspicious(word);
}

export function validateWord(
  input: string,
  timestamp: number,
  context: ValidationContext
): WordValidationResult {
  const normalized = input.trim().toLowerCase();
  const minLength = getDifficultyMinLength(context.difficulty);

  if (!normalized) {
    return {
      input,
      normalized,
      timestamp,
      ruleValid: false,
      duplicate: false,
      inDictionary: false,
      status: "rejected",
      reason: "Empty input"
    };
  }

  if (!/^[a-z]+$/.test(normalized) || normalized.length < minLength) {
    return {
      input,
      normalized,
      timestamp,
      ruleValid: false,
      duplicate: false,
      inDictionary: false,
      status: "rejected",
      reason: `Only letters, minimum ${minLength} characters`
    };
  }

  if (isSuspicious(normalized)) {
    return {
      input,
      normalized,
      timestamp,
      ruleValid: false,
      duplicate: false,
      inDictionary: false,
      status: "rejected",
      reason: "Suspicious string pattern"
    };
  }

  let ruleValid = true;
  let reason = "Valid";

  if (context.gameType === "fluency" && context.requiredLetter) {
    const mustStart = context.requiredLetter.toLowerCase();
    if (!normalized.startsWith(mustStart)) {
      ruleValid = false;
      reason = `Must start with letter ${mustStart.toUpperCase()}`;
    }
  }

  if (context.gameType === "word_chain" && context.previousWord) {
    const last = context.previousWord.slice(-1);
    if (!normalized.startsWith(last)) {
      ruleValid = false;
      reason = `Must start with ${last.toUpperCase()}`;
    }
  }

  if (!ruleValid) {
    return {
      input,
      normalized,
      timestamp,
      ruleValid: false,
      duplicate: false,
      inDictionary: false,
      status: "rejected",
      reason
    };
  }

  const duplicate = context.usedWords.has(normalized);
  if (duplicate) {
    return {
      input,
      normalized,
      timestamp,
      ruleValid: true,
      duplicate: true,
      inDictionary: true,
      status: "rejected",
      reason: "Duplicate word"
    };
  }

  const inBasic = context.basicDictionary.has(normalized);
  const inExtended = context.extendedDictionary.has(normalized);
  const inDictionary = inBasic || inExtended;
  let status: WordStatus = "accepted";
  let reasonDetail = "Accepted (basic)";

  if (inExtended && !inBasic) {
    reasonDetail = "Accepted (extended)";
  }

  if (!inDictionary) {
    status = seemsRealWord(normalized) ? "needs_review" : "rejected";
    reasonDetail = status === "needs_review" ? "Needs review (not in dictionaries)" : "Rejected";
  }

  if (status !== "rejected" && shouldRequireDictionary(context.difficulty) && !inDictionary) {
    status = "rejected";
    reasonDetail = "Very hard mode: word must be in dictionary";
  }

  return {
    input,
    normalized,
    timestamp,
    ruleValid: true,
    duplicate: false,
    inDictionary,
    status,
    reason: reasonDetail
  };
}
