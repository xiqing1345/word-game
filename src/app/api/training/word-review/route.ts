import { NextResponse } from "next/server";
import type { GameType } from "@/lib/training/types";

interface ReviewRequest {
  word: string;
  gameType: GameType;
  requiredLetter?: string;
  previousWord?: string;
  category?: string;
}

interface ReviewResponse {
  accept: boolean;
  confidence: number;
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

function tryParse(raw: string): ReviewResponse | null {
  try {
    const parsed = JSON.parse(raw) as ReviewResponse;
    if (
      typeof parsed.accept === "boolean" &&
      typeof parsed.confidence === "number" &&
      typeof parsed.reason === "string"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function extract(data: ResponsesApiPayload): ReviewResponse | null {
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
    const body = (await request.json()) as ReviewRequest;
    const word = String(body.word || "").trim().toLowerCase();
    const gameType = body.gameType;

    if (!word || !gameType) {
      return NextResponse.json({ error: "word and gameType are required" }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "OPENAI_API_KEY is not configured" }, { status: 500 });
    }

    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const gameHints: string[] = [];
    if (gameType === "fluency" && body.requiredLetter) {
      gameHints.push(`Rule: The word must start with letter ${body.requiredLetter.toUpperCase()}.`);
    }
    if (gameType === "word_chain" && body.previousWord) {
      const expected = body.previousWord.slice(-1).toLowerCase();
      gameHints.push(`Rule: The word should start with '${expected}' based on previous word '${body.previousWord}'.`);
    }
    if (gameType === "category" && body.category) {
      gameHints.push(`Rule: The word should belong to category '${body.category}'.`);
    }

    const instruction = [
      "You are validating a training-game word that was initially accepted pending review.",
      "Return strict JSON only with keys: accept (boolean), confidence (0..1), reason (string).",
      "Accept only if it looks like a real English word and matches the provided game rule.",
      "If uncertain, set accept=false with lower confidence.",
    ].join(" ");

    const inputText = [
      `Game type: ${gameType}`,
      ...gameHints,
      `Word: ${word}`,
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
            name: "word_review_result",
            schema: {
              type: "object",
              properties: {
                accept: { type: "boolean" },
                confidence: { type: "number", minimum: 0, maximum: 1 },
                reason: { type: "string" },
              },
              required: ["accept", "confidence", "reason"],
              additionalProperties: false,
            },
          },
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      return NextResponse.json({ error: "AI review request failed", detail }, { status: 502 });
    }

    const data = (await response.json()) as ResponsesApiPayload;
    const parsed = extract(data);

    if (!parsed) {
      return NextResponse.json({ error: "AI response format not parseable" }, { status: 502 });
    }

    return NextResponse.json(
      {
        accept: Boolean(parsed.accept),
        confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0)),
        reason: String(parsed.reason || ""),
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to run word AI review", detail: String(error) },
      { status: 500 }
    );
  }
}
