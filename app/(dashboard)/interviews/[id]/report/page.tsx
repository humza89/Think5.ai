import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { requireInterviewAccess, AuthError, getAuthenticatedUser } from "@/lib/auth";
import { InterviewReportViewer } from "@/components/interview/InterviewReportViewer";
import { getSignedPlaybackUrl } from "@/lib/media-storage";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Auth check — recruiter must own the interview or be admin
  try {
    await requireInterviewAccess(id);
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/auth/signin");
    }
    throw error;
  }

  const interview = await prisma.interview.findUnique({
    where: { id },
    include: {
      candidate: {
        select: {
          id: true,
          fullName: true,
          currentTitle: true,
        },
      },
      report: true,
      template: {
        select: { isShadow: true },
      },
    },
  });

  if (!interview || !interview.report) {
    return notFound();
  }

  // Shadow template reports are only visible to admins
  if (interview.template?.isShadow) {
    try {
      const { profile } = await getAuthenticatedUser();
      if (profile?.role !== "admin") {
        return notFound();
      }
    } catch {
      return notFound();
    }
  }

  const report = interview.report;

  // Resolve signed R2 playback URL so hiring companies can watch the recorded interview video
  let playbackUrl: string | undefined = interview.recordingUrl || interview.videoUrl || undefined;
  try {
    const signed = await getSignedPlaybackUrl(interview.id, 3600);
    if (signed) playbackUrl = signed;
  } catch {
    // Fallback to stored recordingUrl when R2 isn't configured locally
  }

  return (
    <>
      <div className="mb-6 no-print">
        <Link
          href="/interviews"
          className="text-sm text-blue-600 hover:underline"
        >
          &larr; Back to Interviews
        </Link>
      </div>

      <InterviewReportViewer
          report={{
            overallScore: report.overallScore ?? interview.overallScore,
            recommendation: report.recommendation,
            summary: report.summary,
            technicalSkills: report.technicalSkills as any,
            softSkills: report.softSkills as any,
            domainExpertise: report.domainExpertise,
            clarityStructure: report.clarityStructure,
            problemSolving: report.problemSolving,
            communicationScore: report.communicationScore,
            measurableImpact: report.measurableImpact,
            strengths: report.strengths as string[] | null,
            areasToImprove: report.areasToImprove as string[] | null,
            hiringAdvice: report.hiringAdvice,
            integrityScore: report.integrityScore,
            integrityFlags: report.integrityFlags as any,
            // Phase 1 enhanced fields
            headline: report.headline,
            confidenceLevel: report.confidenceLevel,
            professionalExperience: report.professionalExperience,
            roleFit: report.roleFit,
            culturalFit: report.culturalFit,
            thinkingJudgment: report.thinkingJudgment,
            riskSignals: report.riskSignals as any,
            hypothesisOutcomes: report.hypothesisOutcomes as any,
            evidenceHighlights: report.evidenceHighlights as any,
            jobMatchScore: report.jobMatchScore,
            requirementMatches: report.requirementMatches as any,
            environmentFitNotes: report.environmentFitNotes,
            memoryIntegrityScorecard: (report as any).memoryIntegrityScorecard ?? null,
          }}
          candidateName={interview.candidate.fullName}
          candidateTitle={interview.candidate.currentTitle}
          interviewType={interview.type}
          interviewDate={interview.createdAt.toISOString()}
          transcript={interview.transcript as any}
          integrityEvents={interview.integrityEvents as any}
          interviewId={interview.id}
          recordingUrl={playbackUrl}
          retakeCount={interview.retakeCount}
          reusableCredentialKey={interview.reusableCredentialKey}
          tooShortFlag={interview.tooShortFlag}
      />
    </>
  );
}
