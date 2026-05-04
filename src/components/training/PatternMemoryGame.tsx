"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getGamePath, getNextGamePath } from "@/lib/training/gameOrder";
import type { DifficultyLevel } from "@/lib/training/types";
import GameRecommendationCard from "@/components/training/GameRecommendationCard";

interface Attempt {
  round: number;
  sequence: string;
  input: string;
  status: "accepted" | "rejected";
  timestamp: number;
  reason: string;
}

const TOKENS = ["▲", "■", "●", "◆", "★", "♥"] as const;

function getSequenceLength(level: DifficultyLevel): number {
  if (level === "easy") return 3;
  if (level === "normal") return 4;
  if (level === "hard") return 5;
  return 6;
}

function getShowMs(level: DifficultyLevel): number {
  if (level === "easy") return 2000;
  if (level === "normal") return 1600;
  if (level === "hard") return 1200;
  return 900;
}

function randomSequence(length: number): string[] {
  return Array.from({ length }, () => TOKENS[Math.floor(Math.random() * TOKENS.length)]);
}

export default function PatternMemoryGame({ durationMs = 60000 }: { durationMs?: number }) {
  const router = useRouter();
  const [phaseGate, setPhaseGate] = useState<"rules" | "playing" | "finished">("rules");
  const [rulesCountdown, setRulesCountdown] = useState(15);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const difficulty: DifficultyLevel = "normal";

  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<"show" | "input">("show");
  const [sequence, setSequence] = useState<string[]>([]);
  const [inputSequence, setInputSequence] = useState<string[]>([]);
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
    const seq = randomSequence(getSequenceLength(difficulty));
    setSequence(seq);
    setInputSequence([]);
    setPhase("show");

    const id = setTimeout(() => {
      setPhase("input");
    }, getShowMs(difficulty));

    return () => clearTimeout(id);
  }, [round, difficulty, isFinished, phaseGate]);

  const handlePick = (token: string) => {
    if (!startedAt || phaseGate !== "playing" || isFinished || phase !== "input") return;

    const next = [...inputSequence, token];
    setInputSequence(next);

    if (next.length === sequence.length) {
      const ok = next.join("") === sequence.join("");
      const attempt: Attempt = {
        round,
        sequence: sequence.join(" "),
        input: next.join(" "),
        status: ok ? "accepted" : "rejected",
        timestamp: Date.now() - startedAt,
        reason: ok ? "Correct sequence" : "Wrong order",
      };

      setAttempts((prev) => [...prev, attempt]);
      setRound((r) => r + 1);
    }
  };

  const saveSession = async () => {
    if (!startedAt || attempts.length === 0) return;

    await fetch("/api/training/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gameType: "pattern_memory",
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

  const restart = () => window.location.assign(`${getGamePath("pattern_memory")}?r=${Date.now()}`);
  const nextGame = () => router.push(getNextGamePath("pattern_memory"));
  const mainMenu = () => router.push("/");

  return (
    <main className="container">
      <section className="panel">
        <button type="button" className="main-menu-float" onClick={mainMenu}>
          Back to Main Menu
        </button>

        <h1 className="game-title">Pattern Memory</h1>
        <p className="subtle">Memorize the symbol pattern, then replay it in the same order.</p>

        {phaseGate === "rules" ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Game Rules</h2>
            <p className="subtle">Please read the rules before you start.</p>
            <div className="completion-stats">
              <p>You will have 60 seconds after the game starts.</p>
              <p>Memorize the pattern and replay the exact order.</p>
              <p>Each round shows a new pattern with difficulty scaling.</p>
              <p>Difficulty can auto-adjust, and you can still set it manually.</p>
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
              gameType="pattern_memory"
              total={attempts.length}
              correct={attempts.filter((a) => a.status === "accepted").length}
            />
          </div>
        ) : phaseGate === "playing" ? (
          <>
            <div className="timer" aria-live="polite">{seconds}s</div>
            <p><strong>Round {round}</strong></p>

            <div className="pattern-display">
              {phase === "show" ? sequence.join(" ") : "• • • •"}
            </div>
            <p className="subtle">{phase === "show" ? "Memorize now..." : "Tap symbols in order"}</p>

            <div className="pattern-buttons">
              {TOKENS.map((token) => (
                <button
                  key={token}
                  type="button"
                  className="token-button"
                  onClick={() => handlePick(token)}
                  disabled={phase !== "input"}
                >
                  {token}
                </button>
              ))}
            </div>

            <div className="subtle">Your input: {inputSequence.join(" ") || "(empty)"}</div>

            <div className="input-row" style={{ marginTop: "1rem" }}>
              <button type="button" className="button" onClick={saveSession} disabled={attempts.length === 0}>
                Save Session
              </button>
            </div>

            <div className="log-list">
              {attempts.slice().reverse().map((a, idx) => (
                <div key={`${a.timestamp}-${idx}`} className="log-item">
                  <strong>Round {a.round}</strong>
                  <span className="status-chip">{a.status}</span>
                  <div className="subtle">target={a.sequence} | input={a.input}</div>
                  <div>{a.reason}</div>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
