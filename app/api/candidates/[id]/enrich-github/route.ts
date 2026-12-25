import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { enrichCandidateGitHub } from "@/lib/github/enrichment";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: candidateId } = await params;
    const { user, profile } = await getAuthenticatedUser();

    // Check permissions: admin, recruiter, or the candidate themselves
    if (profile.role !== "admin" && profile.role !== "recruiter") {
      const candidate = await prisma.candidate.findUnique({
        where: { id: candidateId },
        select: { email: true },
      });
      if (!candidate || candidate.email !== profile.email) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const enrichmentResult = await enrichCandidateGitHub(candidateId);

    return NextResponse.json({
      success: true,
      data: enrichmentResult,
    });
  } catch (error: any) {
    console.error("Enrich GitHub POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
