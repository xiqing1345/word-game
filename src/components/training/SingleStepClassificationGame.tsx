"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getGamePath, getNextGamePath } from "@/lib/training/gameOrder";
import type { DifficultyLevel } from "@/lib/training/types";
import GameRecommendationCard from "@/components/training/GameRecommendationCard";

type Side = "left" | "right";

interface Item {
  label: string;
  side: Side;
}

interface Attempt {
  item: string;
  answer: Side;
  expected: Side;
  status: "accepted" | "rejected";
  timestamp: number;
}

const LEFT_LABEL = "Food";
const RIGHT_LABEL = "Not Food";

const ITEMS: Item[] = [
  { label: "apple", side: "left" },
  { label: "bread", side: "left" },
  { label: "rice", side: "left" },
  { label: "milk", side: "left" },
  { label: "carrot", side: "left" },
  { label: "chair", side: "right" },
  { label: "book", side: "right" },
  { label: "clock", side: "right" },
  { label: "pillow", side: "right" },
  { label: "soap", side: "right" },
];

function pickItem(): Item {
  return ITEMS[Math.floor(Math.random() * ITEMS.length)];
}

export default function SingleStepClassificationGame({ durationMs = 60000 }: { durationMs?: number }) {
  const router = useRouter();
  const [phaseGate, setPhaseGate] = useState<"rules" | "playing" | "finished">("rules");
  const [rulesCountdown, setRulesCountdown] = useState(15);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(durationMs);

  const difficulty: DifficultyLevel = "easy";

  const [currentItem, setCurrentItem] = useState<Item>(pickItem());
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

  const submitChoice = (answer: Side) => {
    if (!startedAt || phaseGate !== "playing" || isFinished) return;

    const ok = answer === currentItem.side;
    const attempt: Attempt = {
      item: currentItem.label,
      answer,
      expected: currentItem.side,
      status: ok ? "accepted" : "rejected",
      timestamp: Date.now() - startedAt,
    };

    setAttempts((prev) => [...prev, attempt]);
    setCurrentItem(pickItem());
  };

  const saveSession = async () => {
    if (!startedAt || attempts.length === 0) return;

    await fetch("/api/training/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gameType: "single_step_classification",
        duration: durationMs,
        words: attempts,
        config: {
          difficulty,
          leftLabel: LEFT_LABEL,
          rightLabel: RIGHT_LABEL,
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

  const restart = () => window.location.assign(`${getGamePath("single_step_classification")}?r=${Date.now()}`);
  const nextGame = () => router.push(getNextGamePath("single_step_classification"));
  const mainMenu = () => router.push("/");

  return (
    <main className="container">
      <section className="panel">
        <button type="button" className="main-menu-float" onClick={mainMenu}>
          Back to Main Menu
        </button>

        <h1 className="game-title">Single-Step Classification</h1>
        <p className="subtle">One item, two choices, one clear decision.</p>

        {phaseGate === "rules" ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Game Rules</h2>
            <p className="subtle">Please read the rules before you start.</p>
            <div className="completion-stats">
              <p>You will have 60 seconds after the game starts.</p>
              <p>One item is shown each round.</p>
              <p>Choose the correct side between Food and Not Food.</p>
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
              gameType="single_step_classification"
              total={attempts.length}
              correct={attempts.filter((a) => a.status === "accepted").length}
            />
          </div>
        ) : phaseGate === "playing" ? (
          <>
            <div className="timer" aria-live="polite">{seconds}s</div>

            <div className="switch-card">
              <div className="switch-mode">Current item</div>
              <div className="switch-stimulus" style={{ fontSize: "2.2rem" }}>{currentItem.label}</div>
            </div>

            <div className="switch-buttons">
              <button type="button" className="button" onClick={() => submitChoice("left")}>{LEFT_LABEL}</button>
              <button type="button" className="button secondary-button" onClick={() => submitChoice("right")}>{RIGHT_LABEL}</button>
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
