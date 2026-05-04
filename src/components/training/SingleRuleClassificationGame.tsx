"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getGamePath, getNextGamePath } from "@/lib/training/gameOrder";
import type { DifficultyLevel } from "@/lib/training/types";
import GameRecommendationCard from "@/components/training/GameRecommendationCard";

type Side = "left" | "right";

interface RuleItem {
  name: string;
  side: Side;
}

interface RuleSet {
  leftLabel: string;
  rightLabel: string;
  items: RuleItem[];
}

interface Attempt {
  item: string;
  answer: Side;
  expected: Side;
  status: "accepted" | "rejected";
  timestamp: number;
}

const RULE_SETS: RuleSet[] = [
  {
    leftLabel: "Animal",
    rightLabel: "Not Animal",
    items: [
      { name: "cat", side: "left" },
      { name: "dog", side: "left" },
      { name: "rabbit", side: "left" },
      { name: "bird", side: "left" },
      { name: "table", side: "right" },
      { name: "chair", side: "right" },
      { name: "phone", side: "right" },
      { name: "book", side: "right" },
    ],
  },
  {
    leftLabel: "Food",
    rightLabel: "Daily Item",
    items: [
      { name: "apple", side: "left" },
      { name: "bread", side: "left" },
      { name: "carrot", side: "left" },
      { name: "rice", side: "left" },
      { name: "toothbrush", side: "right" },
      { name: "towel", side: "right" },
      { name: "soap", side: "right" },
      { name: "key", side: "right" },
    ],
  },
  {
    leftLabel: "Transportation",
    rightLabel: "Furniture",
    items: [
      { name: "bus", side: "left" },
      { name: "bicycle", side: "left" },
      { name: "train", side: "left" },
      { name: "airplane", side: "left" },
      { name: "sofa", side: "right" },
      { name: "desk", side: "right" },
      { name: "cabinet", side: "right" },
      { name: "stool", side: "right" },
    ],
  },
];

function pickRule(level: DifficultyLevel): RuleSet {
  if (level === "easy") return RULE_SETS[0];
  if (level === "normal") return RULE_SETS[Math.floor(Math.random() * 2)];
  return RULE_SETS[Math.floor(Math.random() * RULE_SETS.length)];
}

export default function SingleRuleClassificationGame({ durationMs = 60000 }: { durationMs?: number }) {
  const router = useRouter();
  const [phaseGate, setPhaseGate] = useState<"rules" | "playing" | "finished">("rules");
  const [rulesCountdown, setRulesCountdown] = useState(15);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const difficulty: DifficultyLevel = "normal";

  const [ruleSet, setRuleSet] = useState<RuleSet>(() => pickRule("normal"));
  const [currentItem, setCurrentItem] = useState<RuleItem>(() => ruleSet.items[0]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);

  const isFinished = phaseGate === "finished";
  const seconds = Math.ceil(remainingMs / 1000);

  const nextQuestion = (activeRule: RuleSet) => {
    const idx = Math.floor(Math.random() * activeRule.items.length);
    setCurrentItem(activeRule.items[idx]);
  };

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
    const initialRule = pickRule(difficulty);
    setRuleSet(initialRule);
    nextQuestion(initialRule);
  }, []);

  const submitChoice = (answer: Side) => {
    if (!startedAt || phaseGate !== "playing" || isFinished) return;

    const ok = answer === currentItem.side;
    const attempt: Attempt = {
      item: currentItem.name,
      answer,
      expected: currentItem.side,
      status: ok ? "accepted" : "rejected",
      timestamp: Date.now() - startedAt,
    };

    setAttempts((prev) => [...prev, attempt]);
    nextQuestion(ruleSet);
  };

  const saveSession = async () => {
    if (!startedAt || attempts.length === 0) return;

    await fetch("/api/training/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gameType: "single_rule_classification",
        duration: durationMs,
        words: attempts,
        config: {
          difficulty,
          leftLabel: ruleSet.leftLabel,
          rightLabel: ruleSet.rightLabel,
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

  const restart = () => window.location.assign(`${getGamePath("single_rule_classification")}?r=${Date.now()}`);
  const nextGame = () => router.push(getNextGamePath("single_rule_classification"));
  const mainMenu = () => router.push("/");

  return (
    <main className="container">
      <section className="panel">
        <button type="button" className="main-menu-float" onClick={mainMenu}>
          Back to Main Menu
        </button>

        <h1 className="game-title">Single-Rule Classification</h1>
        <p className="subtle">Classify each item using one clear rule for the whole round.</p>

        {phaseGate === "rules" ? (
          <div className="completion-card" role="status" aria-live="polite">
            <h2>Game Rules</h2>
            <p className="subtle">Please read the rules before you start.</p>
            <div className="completion-stats">
              <p>You will have 60 seconds after the game starts.</p>
              <p>Classify each shown item using one fixed rule pair.</p>
              <p>Pick the correct side as quickly and accurately as possible.</p>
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
              gameType="single_rule_classification"
              total={attempts.length}
              correct={attempts.filter((a) => a.status === "accepted").length}
            />
          </div>
        ) : phaseGate === "playing" ? (
          <>
            <div className="timer" aria-live="polite">{seconds}s</div>

            <div className="switch-card">
              <div className="switch-mode">Rule Pair</div>
              <div className="subtle">Left = {ruleSet.leftLabel} | Right = {ruleSet.rightLabel}</div>
              <div className="switch-stimulus" style={{ fontSize: "2.2rem" }}>{currentItem.name}</div>
            </div>

            <div className="switch-buttons">
              <button type="button" className="button" onClick={() => submitChoice("left")}>{ruleSet.leftLabel}</button>
              <button type="button" className="button secondary-button" onClick={() => submitChoice("right")}>{ruleSet.rightLabel}</button>
            </div>

            <div className="input-row" style={{ marginTop: "1rem" }}>
              <button type="button" className="button" onClick={saveSession} disabled={attempts.length === 0}>Save Session</button>
            </div>

            <div className="log-list">
              {attempts.slice().reverse().map((a, idx) => (
                <div key={`${a.timestamp}-${idx}`} className="log-item">
                  <strong>{a.item}</strong>
                  <span className="status-chip">{a.status}</span>
                  <div className="subtle">answer={a.answer} | expected={a.expected}</div>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
}
