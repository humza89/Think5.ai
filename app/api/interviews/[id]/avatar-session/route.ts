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
    let body: { accessToken?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Body may be empty
    }

    const interview = await prisma.interview.findUnique({
      where: { id },
      select: {
        id: true,
        accessToken: true,
        accessTokenExpiresAt: true,
        job: { select: { title: true, description: true } },
        candidate: { select: { fullName: true, currentTitle: true, skills: true } },
      },
    });
    if (!interview) {
      return NextResponse.json({ error: "Interview not found" }, { status: 404 });
    }

    const auth = resolveAndAssert(request, id, interview, body);
    if (!auth.ok) {
      return auth.response;
    }

    const jobTitle = interview.job?.title || "Software Engineer";
    const jobDesc = interview.job?.description || "";
    const candidateName = interview.candidate?.fullName || "Candidate";
    const candidateTitle = interview.candidate?.currentTitle || "";
    const skills = Array.isArray(interview.candidate?.skills) ? interview.candidate.skills.join(", ") : "";

    const conversationalContext = `Interview for ${jobTitle}. Job Description: ${jobDesc}. Candidate: ${candidateName}, ${candidateTitle}. Skills: ${skills}.`;
    const customGreeting = `Hello ${candidateName}, welcome to your interview for the ${jobTitle} position at Think5. Let's get started!`;

    const provider = getAvatarProvider();
    const session = await provider.createSession({
      interviewId: id,
      likenessId: "aria-default",
      language: "en",
      audioSource: "relay",
      conversationalContext,
      customGreeting,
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

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let body: { sessionId?: string; action?: "answer" | "speak" | "interrupt" | "end"; sdpAnswer?: string; text?: string; accessToken?: string } = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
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
    const { sessionId, action, sdpAnswer, text } = body;

    if (!sessionId || !action) {
      return NextResponse.json({ error: "Missing sessionId or action" }, { status: 400 });
    }

    if (action === "answer") {
      if (!sdpAnswer) {
        return NextResponse.json({ error: "Missing sdpAnswer for answer action" }, { status: 400 });
      }
      if (provider.startSession) {
        await provider.startSession(sessionId, sdpAnswer);
      }
      return NextResponse.json({ success: true });
    } else if (action === "speak") {
      if (!text) {
        return NextResponse.json({ error: "Missing text for speak action" }, { status: 400 });
      }
      if (provider.sendText) {
        await provider.sendText(sessionId, text);
      }
      return NextResponse.json({ success: true });
    } else if (action === "interrupt") {
      await provider.interrupt(sessionId);
      return NextResponse.json({ success: true });
    } else if (action === "end") {
      await provider.end(sessionId);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Avatar session PUT error:", error);
    return NextResponse.json({ error: "Failed to process avatar session action" }, { status: 500 });
  }
}
