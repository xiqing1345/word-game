import TrainingGame from "@/components/training/TrainingGame";

const START_WORDS = ["apple", "rabbit", "tiger", "lion", "dog"] as const;

export default function WordChainPage() {
  const startWord = START_WORDS[Math.floor(Math.random() * START_WORDS.length)];

  return (
    <TrainingGame
      gameType="word_chain"
      title="Word Chain"
      subtitle="Each new word must start with the last letter of the previous accepted word."
      startWord={startWord}
      durationMs={60000}
    />
  );
}
