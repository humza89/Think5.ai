import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resolveAndAssert } from "@/lib/interview-credential";

const WhiteboardPayloadSchema = z.object({
  accessToken: z.string().optional(),
  snapshot: z.record(z.string(), z.unknown()),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = WhiteboardPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid whiteboard payload" }, { status: 400 });
    }

    const interview = await prisma.interview.findUnique({
      where: { id },
      select: { id: true, accessToken: true, accessTokenExpiresAt: true },
    });
    if (!interview) {
      return NextResponse.json({ error: "Interview not found" }, { status: 404 });
    }

    const auth = resolveAndAssert(request, id, interview, body);
    if (!auth.ok) {
      return auth.response;
    }

    await prisma.interview.update({
      where: { id },
      data: {
        whiteboardSnapshot: parsed.data.snapshot as unknown as Record<string, unknown>,
      } as Record<string, unknown>,
    });

    return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Whiteboard save error:", error);
    return NextResponse.json({ error: "Failed to save whiteboard snapshot" }, { status: 500 });
  }
}
