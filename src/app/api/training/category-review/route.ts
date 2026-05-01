import { NextResponse } from "next/server";

interface ReviewRequest {
  word: string;
  category: string;
  categoryLabel?: string;
}

interface ReviewResponse {
  match: boolean;
  confidence: number;
  reason: string;
}

interface ResponsesApiPayload {
  output_text?: string;
  output?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      text?: string;
      [key: string]: unknown;
    }>;
  }>;
}

const OPENAI_API_URL = "https://api.openai.com/v1/responses";

function tryParseReviewJson(raw: string): ReviewResponse | null {
  try {
    const parsed = JSON.parse(raw) as ReviewResponse;
    if (
      typeof parsed.match === "boolean" &&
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

function extractReviewResponse(data: ResponsesApiPayload): ReviewResponse | null {
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    const parsed = tryParseReviewJson(data.output_text.trim());
    if (parsed) return parsed;
  }

  if (!Array.isArray(data.output)) return null;

  for (const item of data.output) {
    if (!Array.isArray(item.content)) continue;
    for (const c of item.content) {
      if (typeof c.text !== "string" || !c.text.trim()) continue;
      const parsed = tryParseReviewJson(c.text.trim());
      if (parsed) return parsed;
    }
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ReviewRequest;
    const word = String(body.word || "").trim().toLowerCase();
    const category = String(body.category || "").trim().toLowerCase();
    const categoryLabel = String(body.categoryLabel || category).trim();

    if (!word || !category) {
      return NextResponse.json(
        { error: "word and category are required" },
        { status: 400 }
      );
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const instruction = [
      "You are reviewing a category-word game answer.",
      "Return JSON only with keys: match (boolean), confidence (0..1), reason (string).",
      "The judgment should be strict and based on normal common English usage.",
      "If uncertain, set match=false and lower confidence.",
    ].join(" ");

    const inputText = `Category: ${categoryLabel} (${category})\nWord: ${word}`;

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
            name: "category_review_result",
            schema: {
              type: "object",
              properties: {
                match: { type: "boolean" },
                confidence: { type: "number", minimum: 0, maximum: 1 },
                reason: { type: "string" },
              },
              required: ["match", "confidence", "reason"],
              additionalProperties: false,
            },
          },
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: "AI review request failed", detail: errText },
        { status: 502 }
      );
    }

    const data = (await response.json()) as ResponsesApiPayload;
    const parsed = extractReviewResponse(data);

    if (!parsed) {
      return NextResponse.json(
        { error: "AI response format not parseable" },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        match: Boolean(parsed.match),
        confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0)),
        reason: String(parsed.reason || ""),
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to run category AI review", detail: String(error) },
      { status: 500 }
    );
  }
}
