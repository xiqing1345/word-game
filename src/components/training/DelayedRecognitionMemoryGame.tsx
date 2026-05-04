"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getGamePath, getNextGamePath } from "@/lib/training/gameOrder";
import type { DifficultyLevel } from "@/lib/training/types";
import GameRecommendationCard from "@/components/training/GameRecommendationCard";

interface RoundData {
  targets: string[];
  options: string[];
}

interface Attempt {
  targets: string[];
  selected: string[];
  status: "accepted" | "rejected";
  timestamp: number;
}

const ITEM_POOL = [
  "apple",
  "cup",
  "key",
  "book",
  "clock",
  "shoe",
  "pen",
  "flower",
  "bread",
  "bottle",
  "bag",
  "spoon",
  "phone",
  "hat",
  "lamp",
  "coin",
] as const;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function targetCount(level: DifficultyLevel): number {
  if (level === "easy") return 2;
  if (level === "normal") return 3;
  return 4;
}

function optionCount(level: DifficultyLevel): number {
  if (level === "easy") return 4;
  if (level === "normal") return 6;
  if (level === "hard") return 7;
  return 8;
}

function studyMs(level: DifficultyLevel): number {
  if (level === "easy") return 2600;
  if (level === "normal") return 2200;
  if (level === "hard") return 1700;
  return 1300;
}

function delayMs(level: DifficultyLevel): number {
  if (level === "easy") return 1500;
  if (level === "normal") return 1200;
  if (level === "hard") return 900;
  return 700;
}

function buildRound(level: DifficultyLevel): RoundData {
  const shuffled = shuffle(Array.from(ITEM_POOL));
  const targets = shuffled.slice(0, targetCount(level));
  const options = shuffle(shuffled.slice(0, optionCount(level)));
  return { targets, options };
}

export default function DelayedRecognitionMemoryGame({ durationMs = 60000 }: { durationMs?: number }) {
  const router = useRouter();
  const [phaseGate, setPhaseGate] = useState<"rules" | "playing" | "finished">("rules");
  const [rulesCountdown, setRulesCountdown] = useState(15);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const difficulty: DifficultyLevel = "normal";

  const [round, setRound] = useState(1);
  const [roundData, setRoundData] = useState<RoundData>(() => buildRound("normal"));
  const [roundPhase, setRoundPhase] = useState<"study" | "delay" | "choose">("study");
  const [selected, setSelected] = useState<string[]>([]);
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

  useEffect(() => {
    if (phaseGate !== "playing" || isFinished) return;

    const data = buildRound(difficulty);
    setRoundData(data);
    setSelected([]);
    setRoundPhase("study");

    const idStudy = setTimeout(() => {
      setRoundPhase("delay");
      const idDelay = setTimeout(() => {
        setRoundPhase("choose");
      }, delayMs(difficulty));
      return () => clearTimeout(idDelay);
    }, studyMs(difficulty));

    return () => clearTimeout(idStudy);
  }, [round, difficulty, phaseGate, isFinished]);

  const toggleOption = (item: string) => {
    if (roundPhase !== "choose") return;
    setSelected((prev) =>
      prev.includes(item) ? prev.filter((v) => v !== item) : [...prev, item]
    );
  };

  const submitRound = () => {
    if (!startedAt || phaseGate !== "playing" || roundPhase !== "choose") return;

    const targetSet = new Set(roundData.targets);
    const selectedSet = new Set(selected);
    const ok =
      roundData.targets.length === selected.length &&
      roundData.targets.every((t) => selectedSet.has(t)) &&
      selected.every((s) => targetSet.has(s));

    const attempt: Attempt = {
      targets: roundData.targets,
      selected,
      status: ok ? "accepted" : "rejected",
      timestamp: Date.now() - startedAt,
    };

    setAttempts((prev) => [...prev, attempt]);
    setRound((r) => r + 1);
  };

  const saveSession = async () => {
    if (!startedAt || attempts.length === 0) return;

    await fetch("/api/training/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gameType: "delayed_recognition_memory",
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

  const restart = () => window.location.assign(`${getGamePath("delayed_recognition_memory")}?r=${Date.now()}`);
  const nextGame = () => router.push(getNextGamePath("delayed_recognition_memory"));
  const mainMenu = () => router.push("/");

  return (
    <main className="container">
      <section className="panel">
        <button type="button" className="main-menu-float" onClick={mainMenu}>
          Back to Main Menu
        </button>

        <h1 className="game-title">Delayed Recognition Memory</h1>
        <p className="subtle">Memorize first, then recognize the same items from mixed options.</p>

        {phaseGate === "rules" ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Game Rules</h2>
            <p className="subtle">Please read the rules before you start.</p>
            <div className="completion-stats">
              <p>You will have 60 seconds after the game starts.</p>
              <p>First study the shown items.</p>
              <p>Then choose only the items that appeared before.</p>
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
              <p>Rounds: {attempts.length}</p>
              <p>Correct: {attempts.filter((a) => a.status === "accepted").length}</p>
              <p>Incorrect: {attempts.filter((a) => a.status === "rejected").length}</p>
            </div>
            <div className="completion-actions">
              <button className="button" type="button" onClick={nextGame}>Next Game</button>
              <button className="button secondary-button" type="button" onClick={restart}>Restart</button>
            </div>
            <GameRecommendationCard
              gameType="delayed_recognition_memory"
              total={attempts.length}
              correct={attempts.filter((a) => a.status === "accepted").length}
            />
          </div>
        ) : phaseGate === "playing" ? (
          <>
            <div className="timer" aria-live="polite">{seconds}s</div>
            <p><strong>Round {round}</strong></p>

            <div className="switch-card">
              <div className="switch-mode">Phase: {roundPhase.toUpperCase()}</div>
              {roundPhase === "study" ? (
                <div className="memory-chip-grid">
                  {roundData.targets.map((item) => (
                    <div key={item} className="memory-chip">{item}</div>
                  ))}
                </div>
              ) : roundPhase === "delay" ? (
                <div className="subtle" style={{ marginTop: "0.5rem" }}>Hold the items in memory...</div>
              ) : (
                <div className="memory-chip-grid">
                  {roundData.options.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`memory-chip-button ${selected.includes(item) ? "active" : ""}`}
                      onClick={() => toggleOption(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="input-row" style={{ marginTop: "0.8rem" }}>
              <button type="button" className="button" onClick={submitRound} disabled={roundPhase !== "choose"}>
                Submit Selection
              </button>
            </div>

            <div className="input-row" style={{ marginTop: "0.6rem" }}>
              <button type="button" className="button secondary-button" onClick={saveSession} disabled={attempts.length === 0}>
                Save Session
              </button>
            </div>

            <div className="log-list">
              {attempts.slice().reverse().map((a, idx) => (
                <div key={`${a.timestamp}-${idx}`} className="log-item">
                  <strong>Round result</strong>
                  <span className="status-chip">{a.status}</span>
                  <div className="subtle">targets=[{a.targets.join(", ")}]</div>
                  <div className="subtle">selected=[{a.selected.join(", ")}]</div>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
