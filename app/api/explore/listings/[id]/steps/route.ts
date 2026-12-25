import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkJobStepPrequalification } from "@/lib/interview-reuse";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: jobId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const prequalifiedCheck = searchParams.get("prequalifiedCheck") === "true";

    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        jobSteps: {
          orderBy: { stepNumber: "asc" },
        },
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    let prequalified = false;
    let prequalificationDetails = null;

    if (prequalifiedCheck) {
      try {
        const { user } = await getAuthenticatedUser();
        const candidate = await prisma.candidate.findFirst({
          where: { email: user.email },
        });

        if (candidate) {
          const result = await checkJobStepPrequalification(candidate.id, jobId);
          prequalified = Boolean(result);
          prequalificationDetails = result;
        }
      } catch (authErr) {
        // Unauthenticated or candidate not found - ignore or return false
      }
    }

    return NextResponse.json({
      steps: job.jobSteps,
      prequalified,
      prequalificationDetails,
    });
  } catch (error: any) {
    console.error("Job steps GET error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
