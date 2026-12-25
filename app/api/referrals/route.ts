import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import crypto from "crypto";

const createReferralSchema = z.object({
  jobId: z.string().optional().or(z.literal("")),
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

    const [referralLinks, attributions] = await Promise.all([
      prisma.referralLink.findMany({
        where: { referrerCandidateId: candidate.id },
        include: { job: { select: { id: true, title: true } } },
      }),
      prisma.referralAttribution.findMany({
        where: { refereeCandidateId: candidate.id },
      }),
    ]);

    // Calculate total earned / pending cents
    const ledgers = await prisma.payoutLedger.findMany({
      where: { candidateId: candidate.id, kind: "REFERRAL" },
    });

    let totalEarnedCents = 0;
    let pendingCents = 0;

    ledgers.forEach((l: any) => {
      if (l.status === "PAID") {
        totalEarnedCents += l.amountCents;
      } else if (l.status === "PENDING" || l.status === "PROCESSING") {
        pendingCents += l.amountCents;
      }
    });

    return NextResponse.json({
      referralLinks,
      attributions,
      totalEarnedCents,
      pendingCents,
    });
  } catch (error: any) {
    console.error("Referrals GET error:", error);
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

    const body = await request.json().catch(() => ({}));
    const validation = createReferralSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { jobId } = validation.data;
    const shortCode = crypto.randomBytes(4).toString("hex");

    const referralLink = await prisma.referralLink.create({
      data: {
        referrerCandidateId: candidate.id,
        jobId: jobId || null,
        shortCode,
      },
    });

    return NextResponse.json({
      success: true,
      referralLink,
      url: `https://think5.ai/r/${shortCode}`,
    });
  } catch (error: any) {
    console.error("Referrals POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
