import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canReceiveWorkTrialPayout } from "@/lib/payouts/settlement";
import { z } from "zod";

const workTrialActionSchema = z.object({
  workTrialId: z.string().min(1),
  action: z.enum(["ACCEPT", "SUBMIT", "APPROVE"]),
  submissionData: z.record(z.string(), z.any()).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { user, profile } = await getAuthenticatedUser();

    let workTrials = [];
    if (profile.role === "candidate") {
      const candidate = await prisma.candidate.findFirst({
        where: { email: profile.email },
      });
      if (candidate) {
        workTrials = await prisma.workTrial.findMany({
          where: { candidateId: candidate.id },
          include: { job: { select: { id: true, title: true } } },
        });
      }
    } else if (profile.role === "recruiter" || profile.role === "admin") {
      const recruiter = await prisma.recruiter.findFirst({
        where: { supabaseUserId: user.id },
      });
      if (recruiter) {
        workTrials = await prisma.workTrial.findMany({
          where: { job: { recruiterId: recruiter.id } },
          include: { candidate: { select: { id: true, fullName: true, email: true } }, job: { select: { id: true, title: true } } },
        });
      } else {
        workTrials = await prisma.workTrial.findMany({
          include: { candidate: { select: { id: true, fullName: true, email: true } }, job: { select: { id: true, title: true } } },
        });
      }
    }

    return NextResponse.json({ workTrials });
  } catch (error: any) {
    console.error("Work trials GET error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { profile } = await getAuthenticatedUser();
    const body = await request.json();
    const validation = workTrialActionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { workTrialId, action, submissionData } = validation.data;

    const workTrial = await prisma.workTrial.findUnique({
      where: { id: workTrialId },
    });
    if (!workTrial) {
      return NextResponse.json({ error: "Work trial not found" }, { status: 404 });
    }

    let updatedTrial;
    let payoutCreated = null;

    if (action === "ACCEPT") {
      if (profile.role !== "candidate") {
        return NextResponse.json({ error: "Only candidates can accept work trials" }, { status: 403 });
      }
      updatedTrial = await prisma.workTrial.update({
        where: { id: workTrialId },
        data: { status: "ACCEPTED" },
      });
    } else if (action === "SUBMIT") {
      if (profile.role !== "candidate") {
        return NextResponse.json({ error: "Only candidates can submit work trials" }, { status: 403 });
      }
      updatedTrial = await prisma.workTrial.update({
        where: { id: workTrialId },
        data: {
          status: "SUBMITTED",
          submissionData: submissionData || {},
          submittedAt: new Date(),
        },
      });
    } else if (action === "APPROVE") {
      if (profile.role !== "recruiter" && profile.role !== "admin") {
        return NextResponse.json({ error: "Recruiter or admin access required to approve" }, { status: 403 });
      }
      updatedTrial = await prisma.workTrial.update({
        where: { id: workTrialId },
        data: { status: "APPROVED" },
      });

      // Check if candidate can receive payout
      const existingPaidCount = await prisma.payoutLedger.count({
        where: { candidateId: workTrial.candidateId, kind: "WORK_TRIAL", status: "PAID" },
      });

      if (canReceiveWorkTrialPayout(existingPaidCount)) {
        payoutCreated = await prisma.payoutLedger.create({
          data: {
            candidateId: workTrial.candidateId,
            amountCents: workTrial.stipendCents || 100000, // default $1,000 or trial stipend
            kind: "WORK_TRIAL",
            status: "PENDING",
            referenceId: workTrial.id,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      workTrial: updatedTrial,
      payoutCreated,
    });
  } catch (error: any) {
    console.error("Work trials POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
