import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPayoutProvider } from "@/lib/contracts/payouts";
import { getIdentityVerificationProvider } from "@/lib/contracts/identity-verification";
import { z } from "zod";

const actionSchema = z.object({
  action: z.enum(["START_PAYOUT_ONBOARDING", "START_IDV"]),
});

export async function GET(request: NextRequest) {
  try {
    const { profile } = await getAuthenticatedUser();
    if (profile.role !== "candidate") {
      return NextResponse.json({ error: "Candidate access required" }, { status: 403 });
    }

    const candidate = await prisma.candidate.findFirst({
      where: { email: profile.email },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Candidate record not found" }, { status: 404 });
    }

    const [ledgerEntries, activeContracts, idvRecords] = await Promise.all([
      prisma.payoutLedger.findMany({
        where: { candidateId: candidate.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.contract.findMany({
        where: { candidateId: candidate.id, status: "ACTIVE" },
        include: { job: { select: { id: true, title: true } } },
      }),
      prisma.identityVerification.findMany({
        where: { candidateId: candidate.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    let totalEarnedCents = 0;
    let pendingCents = 0;
    let onHoldCents = 0;

    ledgerEntries.forEach((l: any) => {
      if (l.status === "PAID") {
        totalEarnedCents += l.amountCents;
      } else if (l.status === "PENDING" || l.status === "PROCESSING") {
        pendingCents += l.amountCents;
      } else if (l.status === "ON_HOLD") {
        onHoldCents += l.amountCents;
      }
    });

    const latestIdv = idvRecords[0] || null;

    return NextResponse.json({
      payoutLedger: ledgerEntries,
      activeContracts,
      summary: {
        totalEarnedCents,
        pendingCents,
        onHoldCents,
      },
      stripeOnboardingStatus: candidate.payoutOnboardingCompleted ? "COMPLETED" : "PENDING",
      identityVerification: latestIdv,
    });
  } catch (error: any) {
    console.error("Candidate earnings GET error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { profile } = await getAuthenticatedUser();
    if (profile.role !== "candidate") {
      return NextResponse.json({ error: "Candidate access required" }, { status: 403 });
    }

    const candidate = await prisma.candidate.findFirst({
      where: { email: profile.email },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Candidate record not found" }, { status: 404 });
    }

    const body = await request.json();
    const validation = actionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { action } = validation.data;

    if (action === "START_PAYOUT_ONBOARDING") {
      const payoutProvider = getPayoutProvider();
      const onboardingLink = await payoutProvider.createOnboardingLink({
        userId: candidate.id,
        email: candidate.email,
        returnUrl: "https://think5.ai/candidate/earnings?onboarding=success",
        refreshUrl: "https://think5.ai/candidate/earnings?onboarding=refresh",
      });

      return NextResponse.json({
        success: true,
        url: onboardingLink.url,
      });
    }

    if (action === "START_IDV") {
      const idvProvider = getIdentityVerificationProvider();
      const inquiry = await idvProvider.createInquiry({
        userId: candidate.id,
        email: candidate.email,
        name: candidate.fullName || "Candidate",
      });

      const savedIdv = await prisma.identityVerification.create({
        data: {
          candidateId: candidate.id,
          status: "PENDING",
          externalInquiryId: inquiry.inquiryId,
          metadata: inquiry as unknown as Record<string, unknown>,
        },
      });

      return NextResponse.json({
        success: true,
        inquiryUrl: `https://verify.think5.ai/start?inquiryId=${inquiry.inquiryId}`,
        identityVerification: savedIdv,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Candidate earnings POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
