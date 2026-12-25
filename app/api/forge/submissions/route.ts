import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { scoreGoldSetSubmission } from "@/lib/forge/qa-engine";
import { z } from "zod";

const submitTaskSchema = z.object({
  taskItemId: z.string().min(1),
  outputContent: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const { profile } = await getAuthenticatedUser();
    if (profile.role !== "candidate") {
      return NextResponse.json({ error: "Only candidates can submit task submissions" }, { status: 403 });
    }

    const candidate = await prisma.candidate.findFirst({
      where: { email: profile.email },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Candidate record not found" }, { status: 404 });
    }

    const body = await request.json();
    const validation = submitTaskSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { taskItemId, outputContent } = validation.data;

    const taskItem = await prisma.taskItem.findUnique({
      where: { id: taskItemId },
    });
    if (!taskItem) {
      return NextResponse.json({ error: "Task item not found" }, { status: 404 });
    }

    let goldMatchScore = null;
    if (taskItem.isGoldSet && taskItem.goldExpected) {
      try {
        const expectedObj = (taskItem.goldExpected as Record<string, unknown>) || {};
        const actualObj = typeof outputContent === "string" ? JSON.parse(outputContent) : (outputContent as Record<string, unknown>);
        const scoreResult = scoreGoldSetSubmission(expectedObj, actualObj);
        goldMatchScore = typeof scoreResult === "number" ? scoreResult : 1.0;
      } catch (e) {
        console.warn("Gold set scoring error:", e);
      }
    }

    const submission = await prisma.taskSubmission.create({
      data: {
        taskItemId,
        candidateId: candidate.id,
        outputContent,
        goldMatchScore,
        status: "SUBMITTED",
      },
    });

    return NextResponse.json({
      success: true,
      submission,
      goldMatchScore,
    });
  } catch (error: any) {
    console.error("Forge submissions POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
