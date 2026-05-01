import { NextResponse } from "next/server";
import type { GameType } from "@/lib/training/types";

interface RecommendRequest {
  gameType: GameType;
  total: number;
  correct: number;
}

interface RecommendResponse {
  recommendedGame: GameType;
  gameName: string;
  reason: string;
}

interface ResponsesApiPayload {
  output_text?: string;
  output?: Array<{
    content?: Array<{
      text?: string;
      [key: string]: unknown;
    }>;
  }>;
}

const OPENAI_API_URL = "https://api.openai.com/v1/responses";

const GAME_NAMES: Record<GameType, string> = {
  image_matching: "Image Matching",
  single_step_classification: "Single-Step Classification",
  fluency: "Letter Fluency",
  category: "Category Chain",
  single_rule_classification: "Single-Rule Classification",
  delayed_recognition_memory: "Delayed Recognition Memory",
  word_chain: "Word Chain",
  pattern_memory: "Pattern Memory",
  task_switch: "Dual Task Switch",
};

const GAME_CATALOG = `
Available games (gameType: gameName — description):
- image_matching: Image Matching [Tier C, easiest] — find the identical emoji from a small set of options; one tap per round.
- single_step_classification: Single-Step Classification [Tier C, easiest] — classify each word as Food or Not Food with a single tap.
- fluency: Letter Fluency [Tier C, easiest] — type as many words as possible starting with a given letter in 60 seconds.
- category: Category Chain [Tier B, moderate] — type as many words as possible belonging to a shown category in 60 seconds.
- single_rule_classification: Single-Rule Classification [Tier B, moderate] — rapidly tap the correct side for each shown item based on one fixed rule pair (e.g., Animal vs Not Animal).
- delayed_recognition_memory: Delayed Recognition Memory [Tier B, moderate] — study a short word list, wait through a blank delay, then identify only the original words from a larger mixed set.
- word_chain: Word Chain [Tier A, hardest] — each submitted word must start with the last letter of the previous accepted word; 60 seconds.
- pattern_memory: Pattern Memory [Tier A, hardest] — a symbol sequence is shown briefly; memorize it and reproduce the exact order by tapping buttons.
- task_switch: Dual Task Switch [Tier A, hardest] — classify letters (Vowel/Consonant) or numbers (Odd/Even) while the active rule switches unpredictably between rounds.

Tier progression (easiest to hardest): C → B → A
`.trim();

function tryParse(raw: string): RecommendResponse | null {
  try {
    const parsed = JSON.parse(raw) as RecommendResponse;
    if (
      typeof parsed.recommendedGame === "string" &&
      typeof parsed.gameName === "string" &&
      typeof parsed.reason === "string"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function extract(data: ResponsesApiPayload): RecommendResponse | null {
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    const parsed = tryParse(data.output_text.trim());
    if (parsed) return parsed;
  }
  if (!Array.isArray(data.output)) return null;
  for (const item of data.output) {
    if (!Array.isArray(item.content)) continue;
    for (const c of item.content) {
      if (typeof c.text !== "string" || !c.text.trim()) continue;
      const parsed = tryParse(c.text.trim());
      if (parsed) return parsed;
    }
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RecommendRequest;
    const { gameType, total, correct } = body;

    if (!gameType || typeof total !== "number" || typeof correct !== "number") {
      return NextResponse.json({ error: "gameType, total and correct are required" }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OPENAI_API_KEY is not configured" }, { status: 500 });
    }

    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

    const instruction = [
      "You are a cognitive training coach.",
      "Based on a player's game performance, recommend the single best next game to play.",
      "If accuracy < 40%: recommend an easier game (lower tier or simpler game in same tier).",
      "If accuracy is 40–70%: recommend a different game in the same or adjacent tier.",
      "If accuracy > 70%: recommend a more challenging game (higher tier or more complex game in same tier).",
      "Never recommend the same game the player just completed.",
      "Return strict JSON only: { recommendedGame: string, gameName: string, reason: string }.",
      "The reason should be one concise sentence explaining why this game fits the player right now.",
    ].join(" ");

    const inputText = [
      GAME_CATALOG,
      "",
      `Player just completed: ${gameType} (${GAME_NAMES[gameType] ?? gameType})`,
      `Performance: ${correct} correct out of ${total} total (${accuracy}% accuracy)`,
      "",
      "Recommend the best next game.",
    ].join("\n");

    const response = await fetch(OPENAI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: [
          { role: "system", content: [{ type: "input_text", text: instruction }] },
          { role: "user", content: [{ type: "input_text", text: inputText }] },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "game_recommendation",
            schema: {
              type: "object",
              properties: {
                recommendedGame: { type: "string" },
                gameName: { type: "string" },
                reason: { type: "string" },
              },
              required: ["recommendedGame", "gameName", "reason"],
              additionalProperties: false,
            },
          },
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      return NextResponse.json({ error: "AI request failed", detail }, { status: 502 });
    }

    const data = (await response.json()) as ResponsesApiPayload;
    const parsed = extract(data);

    if (!parsed) {
      return NextResponse.json({ error: "AI response format not parseable" }, { status: 502 });
    }

    return NextResponse.json(parsed);
  } catch (err) {
    return NextResponse.json({ error: "Internal server error", detail: String(err) }, { status: 500 });
  }
}
