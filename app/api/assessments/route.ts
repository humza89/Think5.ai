import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { upsertCandidateCredential } from "@/lib/interview-reuse";
import { z } from "zod";

const submitAssessmentSchema = z.object({
  templateId: z.string().min(1),
  responses: z.record(z.string(), z.any()),
});

export async function GET(request: NextRequest) {
  try {
    const templates = await prisma.assessmentTemplate.findMany({
      where: { isPublished: true },
    });

    let attempts: any[] = [];
    let recommended: any[] = [];

    try {
      const { user } = await getAuthenticatedUser();
      const candidate = await prisma.candidate.findFirst({
        where: { email: user.email },
      });

      if (candidate) {
        attempts = await prisma.assessmentAttempt.findMany({
          where: { candidateId: candidate.id },
          include: { template: true },
        });
        recommended = templates.slice(0, 2);
      }
    } catch (e) {
      // Not authenticated as candidate, return published templates only
    }

    return NextResponse.json({
      assessmentTemplates: templates,
      attempts,
      recommendedAssessments: recommended,
    });
  } catch (error: any) {
    console.error("Assessments GET error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, profile } = await getAuthenticatedUser();
    if (profile.role !== "candidate") {
      return NextResponse.json({ error: "Only candidates can submit assessments" }, { status: 403 });
    }

    const candidate = await prisma.candidate.findFirst({
      where: { email: profile.email },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Candidate record not found" }, { status: 404 });
    }

    const body = await request.json();
    const validation = submitAssessmentSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { templateId, responses } = validation.data;

    const template = await prisma.assessmentTemplate.findUnique({
      where: { id: templateId },
    });
    if (!template) {
      return NextResponse.json({ error: "Assessment template not found" }, { status: 404 });
    }

    // Simple grading logic: compare responses against template questions / answer key or calculate score
    const questions: any = template.questions || [];
    let correctCount = 0;
    let totalQuestions = questions.length || 1;

    questions.forEach((q: any, idx: number) => {
      const userAns = responses[q.id || idx];
      if (userAns !== undefined && userAns === q.correctAnswer) {
        correctCount++;
      }
    });

    const score = Math.round((correctCount / totalQuestions) * 100);
    const passingScore = template.passingScore || 70;
    const passed = score >= passingScore;

    const attempt = await prisma.assessmentAttempt.create({
      data: {
        candidateId: candidate.id,
        templateId,
        responses,
        score,
        passed,
        status: "COMPLETED",
      },
    });

    if (passed) {
      await upsertCandidateCredential({
        candidateId: candidate.id,
        credentialKey: templateId,
        sourceType: "ASSESSMENT",
        assessmentAttemptId: attempt.id,
        score,
        passingScore,
        metadata: { templateId, attemptId: attempt.id, title: template.title },
      }).catch((e) => {
        console.warn("Upsert credential warning:", e);
      });
    }

    return NextResponse.json({
      success: true,
      score,
      passed,
      attempt,
    });
  } catch (error: any) {
    console.error("Assessments POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
