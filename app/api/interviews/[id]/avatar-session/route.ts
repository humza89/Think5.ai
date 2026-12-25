import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAndAssert } from "@/lib/interview-credential";
import { getAvatarProvider } from "@/lib/avatar/providers";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let body = {};
    try {
      body = await request.json();
    } catch {
      // Body may be empty for GET/POST avatar-session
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

    const provider = getAvatarProvider();
    const session = await provider.createSession({
      interviewId: id,
      likenessId: "aria-default",
      language: "en",
      audioSource: "relay",
    });

    return NextResponse.json({
      session,
      provider: provider.name,
      fallbackToAnimated: session.degraded,
    });
  } catch (error) {
    console.error("Avatar session error:", error);
    return NextResponse.json({ error: "Failed to create avatar session" }, { status: 500 });
  }
}
