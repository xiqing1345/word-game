import aliasSource from "@/data/categories/aliases.json";
import categoryMetaSource from "@/data/categories/categoryMeta.json";
import categoryToWordsSource from "@/data/categories/categoryToWords.json";
import wordToCategoriesSource from "@/data/categories/wordToCategories.json";

// Build runtime lookup structures
export const wordToCategories = new Map<string, string[]>(
  Object.entries(wordToCategoriesSource as Record<string, string[]>)
);

export const categoryToWords = new Map<string, string[]>(
  Object.entries(categoryToWordsSource as Record<string, string[]>)
);

export const aliases = new Map<string, string>(
  Object.entries(aliasSource as Record<string, string>)
);

export const categoryMeta = categoryMetaSource as Record<
  string,
  { label: string; description: string }
>;

export const knownCategories = Array.from(categoryToWords.keys());

export function getCategoryLabel(category: string): string {
  return categoryMeta[category]?.label ?? category;
}
