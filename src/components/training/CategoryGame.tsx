"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { basicDictionary, extendedDictionary } from "@/lib/training/dictionary";
import { aliases, getCategoryLabel, wordToCategories } from "@/lib/training/categoryLexicon";
import { validateCategoryWord } from "@/lib/training/categoryValidation";
import { getGamePath, getNextGamePath } from "@/lib/training/gameOrder";
import type { CategoryValidationResult, DifficultyLevel } from "@/lib/training/types";
import GameRecommendationCard from "@/components/training/GameRecommendationCard";

interface CategoryGameProps {
  category: string;
  durationMs?: number;
}

export default function CategoryGame({
  category,
  durationMs = 60000,
}: CategoryGameProps) {
  const router = useRouter();
  const [phase, setPhase] = useState<"rules" | "playing" | "finished">("rules");
  const [rulesCountdown, setRulesCountdown] = useState(15);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [input, setInput] = useState("");
  const [entries, setEntries] = useState<CategoryValidationResult[]>([]);
  const [feedback, setFeedback] = useState<string>("Type a word and press Enter");
  const [lastStatus, setLastStatus] = useState<"accepted" | "rejected" | "needs_review">(
    "needs_review"
  );
  const difficulty: DifficultyLevel = "normal";
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  const isFinished = phase === "finished";

  const categoryLabel = getCategoryLabel(category);

  const reviewNeedsReviewWord = async (
    entry: CategoryValidationResult,
    appendIndex: number
  ) => {
    try {
      const res = await fetch("/api/training/category-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: entry.canonical,
          category,
          categoryLabel,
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
        match: boolean;
        confidence: number;
        reason: string;
      };

      setEntries((prev) => {
        if (!prev[appendIndex]) return prev;
        const next = [...prev];
        const current = next[appendIndex];
        const approved = Boolean(data.match);

        next[appendIndex] = {
          ...current,
          status: approved ? "accepted" : "rejected",
          reason: approved ? "unknown_category_membership" : "wrong_category",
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

  const submitWord = () => {
    if (!startedAt || phase !== "playing" || !input.trim()) return;

    const result = validateCategoryWord(input, Date.now() - startedAt, {
      selectedCategory: category,
      difficulty,
      usedWords: new Set(entries.map((e) => e.normalized)),
      basicDictionary,
      extendedDictionary,
      wordToCategories,
      aliases,
    });

    if (result.status === "needs_review") {
      const provisional: CategoryValidationResult = {
        ...result,
        status: "accepted",
        aiReviewStatus: "pending",
        aiReason: "Queued for AI review",
      };

      setEntries((prev) => {
        const next = [...prev, provisional];
        void reviewNeedsReviewWord(provisional, next.length - 1);
        return next;
      });

      setFeedback("Accepted for now, AI is reviewing...");
      setLastStatus("accepted");
      setInput("");
      return;
    }

    setEntries((prev) => [...prev, result]);

    setFeedback(result.reason ?? "accepted");
    setLastStatus(result.status);
    setInput("");
  };

  const saveSession = async () => {
    if (!startedAt || saving || entries.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/training/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameType: "category",
          duration: durationMs,
          words: entries,
          config: {
            category,
            difficulty,
          },
          metrics: {
            totalWords: entries.length,
            validWords: entries.filter((e) => e.status === "accepted").length,
            invalidWords: entries.filter((e) => e.status === "rejected").length,
            duplicates: entries.filter((e) => e.duplicate).length,
            avgResponseTime:
              entries.length > 0
                ? Math.round(
                    entries.reduce((s, e) => s + e.timestamp, 0) / entries.length
                  )
                : 0,
            longestChain: 0,
          },
        }),
      });
      const data = (await res.json()) as { id?: string };
      setSavedId(data.id ?? null);
    } finally {
      setSaving(false);
    }
  };

  const accepted = entries.filter((e) => e.status === "accepted").length;
  const needsReview = entries.filter((e) => e.status === "needs_review").length;
  const rejected = entries.filter((e) => e.status === "rejected").length;
  const seconds = Math.ceil(remainingMs / 1000);

  const restartCurrentGame = () => {
    window.location.assign(`${getGamePath("category")}?r=${Date.now()}`);
  };

  const goToNextGame = () => {
    router.push(getNextGamePath("category"));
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

        <h1 className="game-title">Category: {categoryLabel}</h1>
        <p className="subtle">
          Name as many <strong>{categoryLabel.toLowerCase()}</strong> as you can in 60 seconds.
        </p>

        {phase === "rules" ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Game Rules</h2>
            <p className="subtle">Please read the rules before you start.</p>
            <div className="completion-stats">
              <p>You will have 60 seconds after the game starts.</p>
              <p>Type words that belong to the shown category.</p>
              <p>Submit one word at a time.</p>
              <p>Difficulty can auto-adjust, and you can still set it manually.</p>
            </div>
            <div className="completion-actions">
              <button type="button" className="button" onClick={() => setPhase("playing")}>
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
              <p>Total words: {entries.length}</p>
              <p>Accepted: {accepted}</p>
              <p>Rejected: {rejected}</p>
              <p>Needs review: {needsReview}</p>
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
              gameType="category"
              total={entries.length}
              correct={accepted}
            />
          </div>
        ) : null}

        {phase === "playing" ? (
          <>

        {/* Category badge */}
        <div className="category-card" aria-live="polite">
          <div className="category-card-label">Current category</div>
          <div className="category-card-value">{categoryLabel}</div>
          <div className="category-card-hint">
            Type words that belong to this category.
          </div>
        </div>

        <div className="timer" aria-live="polite">{seconds}s</div>

        <div className="input-row">
          <input
            className="word-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitWord();
            }}
            disabled={isFinished}
            placeholder={isFinished ? "Time is up" : "Enter a word"}
            aria-label="Word input"
          />
          <button
            type="button"
            className="button"
            onClick={submitWord}
            disabled={isFinished}
          >
            Submit
          </button>
        </div>

        <div className={`feedback ${lastStatus}`} role="status">
          {feedback}
        </div>

        <div className="summary">
          <p>Total: {entries.length}</p>
          <p>Accepted: {accepted}</p>
          <p>Needs review: {needsReview}</p>
          <p>Rejected: {rejected}</p>
          <p>Duplicates: {entries.filter((e) => e.duplicate).length}</p>
        </div>

        <div className="input-row" style={{ marginTop: "1rem" }}>
          <button
            type="button"
            className="button"
            onClick={saveSession}
            disabled={saving || entries.length === 0}
          >
            {saving ? "Saving…" : "Save Session"}
          </button>
          {savedId ? <span className="subtle">Saved: {savedId}</span> : null}
        </div>

        <div className="log-list" aria-live="polite">
          {entries
            .slice()
            .reverse()
            .map((entry, idx) => (
              <div key={`${entry.timestamp}-${idx}`} className="log-item">
                <strong>{entry.normalized}</strong>
                {entry.canonical !== entry.normalized ? (
                  <span className="subtle"> → {entry.canonical}</span>
                ) : null}
                <span className="status-chip">{entry.status}</span>
                {entry.reason ? (
                  <span className="subtle"> · {entry.reason}</span>
                ) : null}
                <div className="subtle" style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>
                  t={entry.timestamp}ms · basic={String(entry.inBasic)} ·
                  ext={String(entry.inExtended)} · dup={String(entry.duplicate)}
                  {entry.knownCategories.length > 0
                    ? ` · categories: [${entry.knownCategories.join(", ")}]`
                    : ""}
                </div>
                {entry.aiReviewStatus ? (
                  <div className="subtle" style={{ fontSize: "0.82rem", marginTop: "0.2rem" }}>
                    ai_review={entry.aiReviewStatus}
                    {typeof entry.aiConfidence === "number"
                      ? ` · confidence=${entry.aiConfidence.toFixed(2)}`
                      : ""}
                    {entry.aiReason ? ` · ${entry.aiReason}` : ""}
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
