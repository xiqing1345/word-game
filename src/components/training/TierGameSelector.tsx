"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type TierLevel = "A" | "B" | "C";

interface TierMeta {
  level: TierLevel;
  title: string;
  subtitle: string;
  mocaRange: string;
}

interface TierGame {
  title: string;
  description: string;
  href: string;
}

const TIERS: TierMeta[] = [
  {
    level: "A",
    title: "A Tier (High Function)",
    subtitle: "Higher challenge and stronger executive load.",
    mocaRange: "Adjusted MoCA: 26-30",
  },
  {
    level: "B",
    title: "B Tier (Moderate Support)",
    subtitle: "Balanced support with moderate complexity.",
    mocaRange: "Adjusted MoCA: 18-25",
  },
  {
    level: "C",
    title: "C Tier (High Support)",
    subtitle: "Simpler and more guided tasks.",
    mocaRange: "Adjusted MoCA: 0-17",
  },
];

const GAMES_BY_TIER: Record<TierLevel, TierGame[]> = {
  A: [
    {
      title: "Dual Task Switch",
      description: "Switch between letter and number rules under time pressure.",
      href: "/training/task-switch",
    },
    {
      title: "Pattern Memory",
      description: "Remember and replay symbol sequences with increasing complexity.",
      href: "/training/pattern-memory",
    },
    {
      title: "Word Chain",
      description: "Maintain sequence constraints while generating valid words.",
      href: "/training/word-chain",
    },
  ],
  B: [
    {
      title: "Single-Rule Classification",
      description: "Classify each item with one stable rule pair, such as animals vs non-animals.",
      href: "/training/single-rule-classification",
    },
    {
      title: "Delayed Recognition Memory",
      description: "Memorize items first, then identify them from a mixed candidate set.",
      href: "/training/delayed-recognition-memory",
    },
    {
      title: "Category Chain",
      description: "Single-rule category production with AI-assisted review.",
      href: "/training/category",
    },
  ],
  C: [
    {
      title: "Image Matching",
      description: "Find and tap the option that matches the target image.",
      href: "/training/image-matching",
    },
    {
      title: "Single-Step Classification",
      description: "One item, two choices, one clear decision each turn.",
      href: "/training/single-step-classification",
    },
    {
      title: "Letter Fluency",
      description: "Simple and direct word production with clear constraints.",
      href: "/training/fluency",
    },
  ],
};

export default function TierGameSelector() {
  const [selectedTier, setSelectedTier] = useState<TierLevel | null>(null);

  const activeTier = useMemo(
    () => TIERS.find((tier) => tier.level === selectedTier) ?? null,
    [selectedTier]
  );

  return (
    <section className="panel">
      <h1 className="game-title">Cognitive Training Games</h1>
      <p className="subtle">Step 1: Choose your support tier. Step 2: Start a game from that tier.</p>

      <div className="tier-grid">
        {TIERS.map((tier) => (
          <button
            key={tier.level}
            type="button"
            className={`tier-button ${selectedTier === tier.level ? "active" : ""}`}
            onClick={() => setSelectedTier(tier.level)}
          >
            <div className="tier-button-title">{tier.title}</div>
            <div className="tier-button-subtle">{tier.mocaRange}</div>
          </button>
        ))}
      </div>

      {activeTier ? (
        <div className="tier-panel" aria-live="polite">
          <h2>{activeTier.title}</h2>
          <p className="subtle">{activeTier.subtitle}</p>
          <p className="subtle">{activeTier.mocaRange}</p>

          <div className="menu-grid">
            {GAMES_BY_TIER[activeTier.level].map((game) => (
              <Link key={game.href} href={game.href} className="menu-card">
                <div>{game.title}</div>
                <div className="subtle" style={{ marginTop: "0.35rem", fontWeight: 500 }}>
                  {game.description}
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div className="tier-panel" aria-live="polite">
          <p className="subtle">Select A, B, or C to view the corresponding games.</p>
        </div>
      )}
    </section>
  );
}
