"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getGamePath, getNextGamePath } from "@/lib/training/gameOrder";
import type { DifficultyLevel } from "@/lib/training/types";
import GameRecommendationCard from "@/components/training/GameRecommendationCard";

interface Attempt {
  mode: "letter" | "number";
  stimulus: string;
  expected: string;
  answer: string;
  status: "accepted" | "rejected";
  timestamp: number;
}

const LETTERS = ["A", "E", "I", "O", "U", "B", "C", "D", "F", "G", "H", "K", "L", "M"];
const NUMBERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const VOWELS = new Set(["A", "E", "I", "O", "U"]);

function nextMode(level: DifficultyLevel, index: number, prev: "letter" | "number"): "letter" | "number" {
  const forceSwitchEvery = level === "easy" ? 5 : level === "normal" ? 4 : level === "hard" ? 3 : 2;
  if (index % forceSwitchEvery === 0) {
    return prev === "letter" ? "number" : "letter";
  }
  return Math.random() > 0.5 ? "letter" : "number";
}

export default function TaskSwitchGame({ durationMs = 60000 }: { durationMs?: number }) {
  const router = useRouter();
  const [phaseGate, setPhaseGate] = useState<"rules" | "playing" | "finished">("rules");
  const [rulesCountdown, setRulesCountdown] = useState(15);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const difficulty: DifficultyLevel = "normal";

  const [trial, setTrial] = useState(1);
  const [mode, setMode] = useState<"letter" | "number">("letter");
  const [stimulus, setStimulus] = useState("A");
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
    const m = nextMode(difficulty, trial, mode);
    setMode(m);
    setStimulus(m === "letter"
      ? LETTERS[Math.floor(Math.random() * LETTERS.length)]
      : NUMBERS[Math.floor(Math.random() * NUMBERS.length)]);
  }, [trial, difficulty, isFinished, phaseGate]);

  const expectedAnswer = mode === "letter"
    ? (VOWELS.has(stimulus) ? "vowel" : "consonant")
    : (Number(stimulus) % 2 === 0 ? "even" : "odd");

  const submitAnswer = (answer: string) => {
    if (!startedAt || phaseGate !== "playing" || isFinished) return;
    const ok = answer === expectedAnswer;
    const attempt: Attempt = {
      mode,
      stimulus,
      expected: expectedAnswer,
      answer,
      status: ok ? "accepted" : "rejected",
      timestamp: Date.now() - startedAt,
    };
    setAttempts((prev) => [...prev, attempt]);
    setTrial((n) => n + 1);
  };

  const saveSession = async () => {
    if (!startedAt || attempts.length === 0) return;

    await fetch("/api/training/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gameType: "task_switch",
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

  const restart = () => window.location.assign(`${getGamePath("task_switch")}?r=${Date.now()}`);
  const nextGame = () => router.push(getNextGamePath("task_switch"));
  const mainMenu = () => router.push("/");

  return (
    <main className="container">
      <section className="panel">
        <button type="button" className="main-menu-float" onClick={mainMenu}>
          Back to Main Menu
        </button>

        <h1 className="game-title">Dual Task Switch</h1>
        <p className="subtle">Classify letters and numbers while the rule keeps changing.</p>

        {phaseGate === "rules" ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Game Rules</h2>
            <p className="subtle">Please read the rules before you start.</p>
            <div className="completion-stats">
              <p>You will have 60 seconds after the game starts.</p>
              <p>In LETTER mode, choose Vowel or Consonant.</p>
              <p>In NUMBER mode, choose Odd or Even.</p>
              <p>The active mode can switch frequently.</p>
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
              gameType="task_switch"
              total={attempts.length}
              correct={attempts.filter((a) => a.status === "accepted").length}
            />
          </div>
        ) : phaseGate === "playing" ? (
          <>
            <div className="timer" aria-live="polite">{seconds}s</div>

            <div className="switch-card">
              <div className="switch-mode">Mode: {mode === "letter" ? "LETTER" : "NUMBER"}</div>
              <div className="switch-stimulus">{stimulus}</div>
            </div>

            <div className="switch-buttons">
              {mode === "letter" ? (
                <>
                  <button type="button" className="button" onClick={() => submitAnswer("vowel")}>Vowel</button>
                  <button type="button" className="button secondary-button" onClick={() => submitAnswer("consonant")}>Consonant</button>
                </>
              ) : (
                <>
                  <button type="button" className="button" onClick={() => submitAnswer("odd")}>Odd</button>
                  <button type="button" className="button secondary-button" onClick={() => submitAnswer("even")}>Even</button>
                </>
              )}
            </div>

            <div className="input-row" style={{ marginTop: "1rem" }}>
              <button type="button" className="button" onClick={saveSession} disabled={attempts.length === 0}>
                Save Session
              </button>
            </div>

            <div className="log-list">
              {attempts.slice().reverse().map((a, idx) => (
                <div key={`${a.timestamp}-${idx}`} className="log-item">
                  <strong>{a.mode.toUpperCase()} {a.stimulus}</strong>
                  <span className="status-chip">{a.status}</span>
                  <div className="subtle">expected={a.expected} | answer={a.answer}</div>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
