"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { basicDictionary, extendedDictionary } from "@/lib/training/dictionary";
import { getGamePath, getNextGamePath } from "@/lib/training/gameOrder";
import { computeMetrics } from "@/lib/training/metrics";
import type { DifficultyLevel, GameType, TrainingSessionPayload, WordValidationResult } from "@/lib/training/types";
import { validateWord } from "@/lib/training/validation";
import GameRecommendationCard from "@/components/training/GameRecommendationCard";

interface TrainingGameProps {
  gameType: GameType;
  title: string;
  subtitle: string;
  durationMs?: number;
  requiredLetter?: string;
  category?: string;
  startWord?: string;
}

export default function TrainingGame({
  gameType,
  title,
  subtitle,
  durationMs = 60000,
  requiredLetter,
  category,
  startWord
}: TrainingGameProps) {
  const router = useRouter();
  const [phase, setPhase] = useState<"rules" | "playing" | "finished">("rules");
  const [rulesCountdown, setRulesCountdown] = useState(15);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [input, setInput] = useState("");
  const [entries, setEntries] = useState<WordValidationResult[]>([]);
  const [feedback, setFeedback] = useState<string>("Type a word and press Enter");
  const [status, setStatus] = useState<"accepted" | "rejected" | "needs_review">("needs_review");
  const difficulty: DifficultyLevel = "normal";
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  const previousWord = useMemo(() => {
    const chainEligible = entries.filter(
      (e) => e.status === "accepted" || e.status === "needs_review"
    );
    return chainEligible.at(-1)?.normalized || startWord;
  }, [entries, startWord]);

  const currentChainLetter = useMemo(() => {
    if (gameType !== "word_chain" || !previousWord) {
      return null;
    }

    return previousWord.slice(-1).toUpperCase();
  }, [gameType, previousWord]);

  const isFinished = phase === "finished";

  const introRules = useMemo(() => {
    const base = [
      "You will have 60 seconds after the game starts.",
      "Submit one word at a time.",
    ];

    if (gameType === "fluency" && requiredLetter) {
      base.push(`Every word must start with ${requiredLetter.toUpperCase()}.`);
    }

    if (gameType === "word_chain") {
      base.push("Each new word must start with the last letter of the previous valid word.");
    }

    return base;
  }, [gameType, requiredLetter]);

  useEffect(() => {
    if (phase !== "rules") {
      return;
    }

    setRulesCountdown(15);
    const id = setInterval(() => {
      setRulesCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setPhase("playing");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "playing") {
      return;
    }

    const now = Date.now();
    setStartedAt(now);
    const id = setInterval(() => {
      const elapsed = Date.now() - now;
      const left = Math.max(0, durationMs - elapsed);
      setRemainingMs(left);
      if (left <= 0) {
        clearInterval(id);
        setPhase("finished");
      }
    }, 100);
    return () => clearInterval(id);
  }, [durationMs, phase]);

  const reviewNeedsReviewWord = async (
    entry: WordValidationResult,
    appendIndex: number,
    previousWordAtSubmit?: string
  ) => {
    try {
      const res = await fetch("/api/training/word-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: entry.normalized,
          gameType,
          requiredLetter,
          previousWord: previousWordAtSubmit,
          category,
        }),
      });

      if (!res.ok) {
        const detail = await res.text();
        setEntries((prev) => {
          if (!prev[appendIndex]) return prev;
          const next = [...prev];
          next[appendIndex] = {
            ...next[appendIndex],
            aiReviewStatus: "error",
            aiReason: `AI review failed: ${detail}`,
          };
          return next;
        });
        return;
      }

      const data = (await res.json()) as {
        accept: boolean;
        confidence: number;
        reason: string;
      };

      setEntries((prev) => {
        if (!prev[appendIndex]) return prev;
        const next = [...prev];
        const approved = Boolean(data.accept);
        next[appendIndex] = {
          ...next[appendIndex],
          status: approved ? "accepted" : "rejected",
          reason: approved ? "Accepted by AI review" : "Rejected by AI review",
          aiReviewStatus: approved ? "approved" : "rejected",
          aiConfidence: Number(data.confidence) || 0,
          aiReason: data.reason || "",
        };
        return next;
      });
    } catch (error) {
      setEntries((prev) => {
        if (!prev[appendIndex]) return prev;
        const next = [...prev];
        next[appendIndex] = {
          ...next[appendIndex],
          aiReviewStatus: "error",
          aiReason: `AI review error: ${String(error)}`,
        };
        return next;
      });
    }
  };

  const submitWord = () => {
    if (!startedAt || phase !== "playing" || !input.trim()) {
      return;
    }

    const result = validateWord(input, Date.now() - startedAt, {
      gameType,
      requiredLetter,
      category,
      previousWord,
      difficulty,
      usedWords: new Set(entries.map((e) => e.normalized)),
      basicDictionary,
      extendedDictionary
    });

    if (result.status === "needs_review") {
      const provisional: WordValidationResult = {
        ...result,
        status: "accepted",
        reason: "Accepted (pending AI review)",
        aiReviewStatus: "pending",
        aiReason: "Queued for AI review",
      };

      const previousWordAtSubmit = previousWord;
      setEntries((prev) => {
        const next = [...prev, provisional];
        void reviewNeedsReviewWord(provisional, next.length - 1, previousWordAtSubmit);
        return next;
      });
      setFeedback("Accepted for now, AI is reviewing...");
      setStatus("accepted");
    } else {
      setEntries((prev) => [...prev, result]);
      setFeedback(result.reason);
      setStatus(result.status);
    }

    setInput("");
  };

  const saveSession = async () => {
    if (!startedAt || saving || entries.length === 0) {
      return;
    }

    setSaving(true);

    const payload: TrainingSessionPayload = {
      gameType,
      duration: durationMs,
      words: entries,
      config: {
        requiredLetter: requiredLetter || "",
        category: category || "",
        startWord: startWord || "",
        difficulty,
      },
      metrics: computeMetrics(entries)
    };

    try {
      const res = await fetch("/api/training/sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      const data = (await res.json()) as { id?: string };
      setSavedId(data.id || null);
    } catch {
      setSavedId(null);
    } finally {
      setSaving(false);
    }
  };

  const metrics = computeMetrics(entries);
  const seconds = Math.ceil(remainingMs / 1000);

  const currentPath = getGamePath(gameType);
  const nextPath = getNextGamePath(gameType);

  const restartCurrentGame = () => {
    router.push(`${currentPath}?r=${Date.now()}`);
  };

  const goToNextGame = () => {
    router.push(nextPath);
  };

  const goToMainMenu = () => {
    router.push("/");
  };

  return (
    <main className="container">
      <section className="panel">
        <button type="button" className="main-menu-float" onClick={goToMainMenu}>
          Back to Main Menu
        </button>

        <h1 className="game-title">{title}</h1>
        <p className="subtle">{subtitle}</p>

        {phase === "rules" ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Game Rules</h2>
            <p className="subtle">Please read the rules before you start.</p>
            <div className="completion-stats">
              {introRules.map((rule) => (
                <p key={rule}>{rule}</p>
              ))}
            </div>
            <div className="completion-actions">
              <button
                type="button"
                className="button"
                onClick={() => setPhase("playing")}
              >
                I understand
              </button>
              <button type="button" className="button secondary-button" disabled>
                Starting in {rulesCountdown}s
              </button>
            </div>
          </div>
        ) : null}

        {isFinished ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Congratulations! You completed this game.</h2>
            <p className="subtle">Great work. You can continue to the next game or restart this one.</p>
            <div className="completion-stats">
              <p>Total words: {metrics.totalWords}</p>
              <p>Accepted: {metrics.validWords}</p>
              <p>Rejected: {metrics.invalidWords}</p>
              <p>Needs review: {entries.filter((e) => e.status === "needs_review").length}</p>
              <p>Average response: {metrics.avgResponseTime} ms</p>
            </div>
            <div className="completion-actions">
              <button type="button" className="button" onClick={goToNextGame}>
                Next Game
              </button>
              <button type="button" className="button secondary-button" onClick={restartCurrentGame}>
                Restart
              </button>
            </div>
            <GameRecommendationCard
              gameType={gameType}
              total={metrics.totalWords}
              correct={metrics.validWords}
            />
          </div>
        ) : null}

        {phase === "playing" ? (
          <>
        {requiredLetter ? <p>Target letter: <strong>{requiredLetter.toUpperCase()}</strong></p> : null}
        {category ? <p>Category: <strong>{category}</strong></p> : null}
        {startWord ? <p>Start word: <strong>{startWord}</strong></p> : null}
        {currentChainLetter ? (
          <div className="letter-card" aria-live="polite">
            <div className="letter-card-label">Current letter</div>
            <div className="letter-card-value">{currentChainLetter}</div>
            <div className="letter-card-hint">Your next word should start with this letter.</div>
          </div>
        ) : null}

        <div className="timer" aria-live="polite">{seconds}s</div>

        <div className="input-row">
          <input
            className="word-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                submitWord();
              }
            }}
            disabled={isFinished}
            placeholder={isFinished ? "Time is up" : "Enter word"}
            aria-label="Word input"
          />
          <button type="button" className="button" onClick={submitWord} disabled={isFinished}>
            Submit
          </button>
        </div>

        <div className={`feedback ${status}`} role="status">
          {feedback}
        </div>

        <div className="summary">
          <p>Total: {metrics.totalWords}</p>
          <p>Accepted: {metrics.validWords}</p>
          <p>Rejected: {metrics.invalidWords}</p>
          <p>Needs review: {entries.filter((e) => e.status === "needs_review").length}</p>
          <p>Duplicates: {metrics.duplicates}</p>
          <p>Avg response: {metrics.avgResponseTime} ms</p>
          {gameType === "word_chain" ? <p>Longest chain: {metrics.longestChain}</p> : null}
        </div>

        <div className="input-row" style={{ marginTop: "1rem" }}>
          <button type="button" className="button" onClick={saveSession} disabled={saving || entries.length === 0}>
            {saving ? "Saving..." : "Save Session"}
          </button>
          {savedId ? <span>Saved: {savedId}</span> : null}
        </div>

        <div className="log-list" aria-live="polite">
          {entries.slice().reverse().map((entry, idx) => (
            <div key={`${entry.timestamp}-${idx}`} className="log-item">
              <strong>{entry.normalized}</strong>
              <span className="status-chip">{entry.status}</span>
              <div className="subtle">
                t={entry.timestamp}ms | dict={String(entry.inDictionary)} | dup={String(entry.duplicate)}
              </div>
              <div>{entry.reason}</div>
              {entry.aiReviewStatus ? (
                <div className="subtle" style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>
                  ai_review={entry.aiReviewStatus}
                  {typeof entry.aiConfidence === "number" ? ` | confidence=${entry.aiConfidence.toFixed(2)}` : ""}
                  {entry.aiReason ? ` | ${entry.aiReason}` : ""}
                </div>
              ) : null}
            </div>
          ))}
        </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
