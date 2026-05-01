import { prisma } from "@/lib/prisma";
import type { TrainingSessionPayload } from "@/lib/training/types";
import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as TrainingSessionPayload;
    const now = new Date();

    const session = await prisma.trainingSession.create({
      data: {
        sessionId: body.sessionId || "anonymous",
        gameType: body.gameType,
        startedAt: new Date(now.getTime() - body.duration),
        endedAt: now,
        data: body as unknown as Prisma.InputJsonValue
      }
    });

    return NextResponse.json({ id: session.id }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to store training session", detail: String(error) },
      { status: 500 }
    );
  }
}
