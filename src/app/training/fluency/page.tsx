import TrainingGame from "@/components/training/TrainingGame";

const LETTER_POOL = ["f", "s", "m", "b", "t"] as const;

export default function FluencyPage() {
  const requiredLetter = LETTER_POOL[Math.floor(Math.random() * LETTER_POOL.length)];

  return (
    <TrainingGame
      gameType="fluency"
      title="Letter Fluency"
      subtitle="Type as many words as possible that start with the target letter in 60 seconds."
      requiredLetter={requiredLetter}
      durationMs={60000}
    />
  );
}
