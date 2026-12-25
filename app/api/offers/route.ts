import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeReferralCapCents } from "@/lib/payouts/settlement";
import { z } from "zod";

const updateOfferSchema = z.object({
  offerId: z.string().min(1),
  action: z.enum(["ACCEPT", "DECLINE"]),
  acceptTow: z.boolean().optional(),
  acceptCiiaa: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { user, profile } = await getAuthenticatedUser();

    let offers = [];
    if (profile.role === "candidate") {
      const candidate = await prisma.candidate.findFirst({
        where: { email: profile.email },
      });
      if (candidate) {
        offers = await prisma.offer.findMany({
          where: { candidateId: candidate.id },
          include: { job: { select: { id: true, title: true, company: true } } },
        });
      }
    } else if (profile.role === "recruiter" || profile.role === "admin") {
      const recruiter = await prisma.recruiter.findFirst({
        where: { supabaseUserId: user.id },
      });
      if (recruiter) {
        offers = await prisma.offer.findMany({
          where: { job: { recruiterId: recruiter.id } },
          include: { candidate: { select: { id: true, fullName: true, email: true } }, job: { select: { id: true, title: true } } },
        });
      } else {
        offers = await prisma.offer.findMany({
          include: { candidate: { select: { id: true, fullName: true, email: true } }, job: { select: { id: true, title: true } } },
        });
      }
    }

    return NextResponse.json({ offers });
  } catch (error: any) {
    console.error("Offers GET error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { profile } = await getAuthenticatedUser();
    if (profile.role !== "candidate") {
      return NextResponse.json({ error: "Only candidates can accept or decline offers" }, { status: 403 });
    }

    const candidate = await prisma.candidate.findFirst({
      where: { email: profile.email },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Candidate record not found" }, { status: 404 });
    }

    const body = await request.json();
    const validation = updateOfferSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { offerId, action, acceptTow, acceptCiiaa } = validation.data;

    const offer = await prisma.offer.findUnique({
      where: { id: offerId },
      include: { job: true },
    });

    if (!offer || offer.candidateId !== candidate.id) {
      return NextResponse.json({ error: "Offer not found" }, { status: 404 });
    }

    const newStatus = action === "ACCEPT" ? "ACCEPTED" : "DECLINED";

    const updatedOffer = await prisma.offer.update({
      where: { id: offerId },
      data: { status: newStatus },
    });

    let contract = null;
    if (newStatus === "ACCEPTED") {
      contract = await prisma.contract.create({
        data: {
          candidateId: candidate.id,
          jobId: offer.jobId,
          status: "ACTIVE",
          terms: offer.terms || {},
          startDate: new Date(),
        },
      });

      // Handle referral attribution cap computation if present
      const attribution = await prisma.referralAttribution.findFirst({
        where: { refereeCandidateId: candidate.id, earningsCapCents: null },
      });

      if (attribution) {
        try {
          const basePay = offer.compensationCents || offer.flatRate || 500000;
          const computedCap = computeReferralCapCents({
            contractType: "HOURLY",
            hourlyRateCents: basePay,
            capMultiplier: 4,
          });
          await prisma.referralAttribution.update({
            where: { id: attribution.id },
            data: { earningsCapCents: computedCap },
          });
        } catch (e) {
          console.warn("Compute referral cap warning:", e);
        }
      }
    }

    return NextResponse.json({
      success: true,
      offer: updatedOffer,
      contract,
    });
  } catch (error: any) {
    console.error("Offers POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
