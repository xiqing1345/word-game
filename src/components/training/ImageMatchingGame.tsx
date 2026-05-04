"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getGamePath, getNextGamePath } from "@/lib/training/gameOrder";
import type { DifficultyLevel } from "@/lib/training/types";
import GameRecommendationCard from "@/components/training/GameRecommendationCard";

interface Attempt {
  target: string;
  selected: string;
  status: "accepted" | "rejected";
  timestamp: number;
}

const SYMBOLS = ["🍎", "🍌", "🍓", "🍇", "🥕", "🍞", "🥛", "🥚", "🧸", "🚗", "🦋", "🐶"] as const;

function optionCount(level: DifficultyLevel): number {
  if (level === "easy") return 2;
  if (level === "normal") return 3;
  if (level === "hard") return 4;
  return 5;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildRound(level: DifficultyLevel): { target: string; options: string[] } {
  const pool = shuffle(Array.from(SYMBOLS));
  const target = pool[0];
  const count = optionCount(level);
  const options = shuffle([target, ...pool.slice(1, count)]);
  return { target, options };
}

export default function ImageMatchingGame({ durationMs = 60000 }: { durationMs?: number }) {
  const router = useRouter();
  const [phaseGate, setPhaseGate] = useState<"rules" | "playing" | "finished">("rules");
  const [rulesCountdown, setRulesCountdown] = useState(15);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(durationMs);

  const difficulty: DifficultyLevel = "easy";

  const [roundData, setRoundData] = useState(() => buildRound("easy"));
  const [attempts, setAttempts] = useState<Attempt[]>([]);

  const isFinished = phaseGate === "finished";
  const seconds = Math.ceil(remainingMs / 1000);

  useEffect(() => {
    if (phaseGate !== "rules") return;
    setRulesCountdown(15);
    const id = setInterval(() => {
      setRulesCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setPhaseGate("playing");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phaseGate]);

  useEffect(() => {
    if (phaseGate !== "playing") return;
    const now = Date.now();
    setStartedAt(now);
    const timer = setInterval(() => {
      const elapsed = Date.now() - now;
      const left = Math.max(0, durationMs - elapsed);
      setRemainingMs(left);
      if (left <= 0) {
        clearInterval(timer);
        setPhaseGate("finished");
      }
    }, 100);
    return () => clearInterval(timer);
  }, [durationMs, phaseGate]);

  const submitChoice = (choice: string) => {
    if (!startedAt || phaseGate !== "playing" || isFinished) return;

    const ok = choice === roundData.target;
    const attempt: Attempt = {
      target: roundData.target,
      selected: choice,
      status: ok ? "accepted" : "rejected",
      timestamp: Date.now() - startedAt,
    };

    setAttempts((prev) => [...prev, attempt]);
    setRoundData(buildRound(difficulty));
  };

  const saveSession = async () => {
    if (!startedAt || attempts.length === 0) return;

    await fetch("/api/training/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gameType: "image_matching",
        duration: durationMs,
        words: attempts,
        config: {
          difficulty,
        },
        metrics: {
          totalWords: attempts.length,
          validWords: attempts.filter((a) => a.status === "accepted").length,
          invalidWords: attempts.filter((a) => a.status === "rejected").length,
          duplicates: 0,
          avgResponseTime:
            attempts.length > 0
              ? Math.round(attempts.reduce((sum, a) => sum + a.timestamp, 0) / attempts.length)
              : 0,
          longestChain: 0,
        },
      }),
    });
  };

  const restart = () => window.location.assign(`${getGamePath("image_matching")}?r=${Date.now()}`);
  const nextGame = () => router.push(getNextGamePath("image_matching"));
  const mainMenu = () => router.push("/");

  return (
    <main className="container">
      <section className="panel">
        <button type="button" className="main-menu-float" onClick={mainMenu}>
          Back to Main Menu
        </button>

        <h1 className="game-title">Image Matching</h1>
        <p className="subtle">Look at the target image and pick the exact same one.</p>

        {phaseGate === "rules" ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Game Rules</h2>
            <p className="subtle">Please read the rules before you start.</p>
            <div className="completion-stats">
              <p>You will have 60 seconds after the game starts.</p>
              <p>Find the exact same image as the target.</p>
              <p>Only one tap is needed for each round.</p>
            </div>
            <div className="completion-actions">
              <button type="button" className="button" onClick={() => setPhaseGate("playing")}>I understand</button>
              <button type="button" className="button secondary-button" disabled>Starting in {rulesCountdown}s</button>
            </div>
          </div>
        ) : null}

        {isFinished ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Congratulations! You completed this game.</h2>
            <p className="subtle">Great work. You can continue to the next game or restart this one.</p>
            <div className="completion-stats">
              <p>Trials: {attempts.length}</p>
              <p>Correct: {attempts.filter((a) => a.status === "accepted").length}</p>
              <p>Incorrect: {attempts.filter((a) => a.status === "rejected").length}</p>
            </div>
            <div className="completion-actions">
              <button className="button" type="button" onClick={nextGame}>Next Game</button>
              <button className="button secondary-button" type="button" onClick={restart}>Restart</button>
            </div>
            <GameRecommendationCard
              gameType="image_matching"
              total={attempts.length}
              correct={attempts.filter((a) => a.status === "accepted").length}
            />
          </div>
        ) : phaseGate === "playing" ? (
          <>
            <div className="timer" aria-live="polite">{seconds}s</div>

            <div className="image-target-card">{roundData.target}</div>

            <div className="image-options-grid">
              {roundData.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className="image-option-btn"
                  onClick={() => submitChoice(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>

            <div className="input-row" style={{ marginTop: "1rem" }}>
              <button type="button" className="button secondary-button" onClick={saveSession} disabled={attempts.length === 0}>
                Save Session
              </button>
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
