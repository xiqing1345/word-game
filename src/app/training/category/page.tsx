import CategoryGame from "@/components/training/CategoryGame";

const CATEGORIES = [
  "animals",
  "foods",
  "colors",
  "body_parts",
  "furniture",
  "transportation",
] as const;

export default function CategoryPage() {
  const category = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];

  return <CategoryGame category={category} durationMs={60000} />;
}

