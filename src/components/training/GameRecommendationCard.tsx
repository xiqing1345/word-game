"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GAME_PATHS } from "@/lib/training/gameOrder";
import type { GameType } from "@/lib/training/types";

interface Props {
  gameType: GameType;
  total: number;
  correct: number;
}

interface Recommendation {
  recommendedGame: GameType;
  gameName: string;
  reason: string;
}

export default function GameRecommendationCard({ gameType, total, correct }: Props) {
  const router = useRouter();
  const [rec, setRec] = useState<Recommendation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchRec = async () => {
      try {
        const res = await fetch("/api/training/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ gameType, total, correct }),
        });
        if (!res.ok) {
          setError(true);
          return;
        }
        const data = (await res.json()) as Recommendation;
        setRec(data);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    void fetchRec();
  }, [gameType, total, correct]);

  if (error) return null;

  const path = rec ? GAME_PATHS[rec.recommendedGame] : null;

  return (
    <div className="recommendation-card" aria-live="polite">
      <div className="recommendation-title">AI Recommendation</div>
      {loading ? (
        <p className="subtle" style={{ margin: "0.4rem 0 0" }}>Analyzing your performance...</p>
      ) : rec && path ? (
        <>
          <p style={{ margin: "0.4rem 0 0.15rem", fontWeight: 600 }}>{rec.gameName}</p>
          <p className="subtle" style={{ margin: "0 0 0.6rem" }}>{rec.reason}</p>
          <button
            type="button"
            className="button"
            onClick={() => router.push(path)}
          >
            Play {rec.gameName}
          </button>
        </>
      ) : null}
    </div>
  );
}
