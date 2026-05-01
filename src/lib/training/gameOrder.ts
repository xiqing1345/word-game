import type { GameType } from "@/lib/training/types";

export const GAME_ORDER: GameType[] = [
  "image_matching",
  "single_step_classification",
  "fluency",
  "word_chain",
  "category",
  "single_rule_classification",
  "delayed_recognition_memory",
  "pattern_memory",
  "task_switch",
];

export const GAME_PATHS: Record<GameType, string> = {
  image_matching: "/training/image-matching",
  single_step_classification: "/training/single-step-classification",
  fluency: "/training/fluency",
  word_chain: "/training/word-chain",
  category: "/training/category",
  single_rule_classification: "/training/single-rule-classification",
  delayed_recognition_memory: "/training/delayed-recognition-memory",
  pattern_memory: "/training/pattern-memory",
  task_switch: "/training/task-switch",
};

export function getGamePath(type: GameType): string {
  return GAME_PATHS[type];
}

export function getNextGamePath(type: GameType): string {
  const idx = GAME_ORDER.indexOf(type);
  const next = idx === -1 ? GAME_ORDER[0] : GAME_ORDER[(idx + 1) % GAME_ORDER.length];
  return GAME_PATHS[next];
}
