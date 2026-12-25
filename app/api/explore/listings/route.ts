import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const quickStartSchema = z.object({
  fullName: z.string().min(1),
  email: z.string().email(),
  linkedinUrl: z.string().url().optional().or(z.literal("")),
  jobId: z.string().min(1),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const category = searchParams.get("category"); // PROJECT | ONE_TIME | FULL_TIME
    const q = searchParams.get("q");
    const domain = searchParams.get("domain");
    const country = searchParams.get("country");
    const workArrangement = searchParams.get("workArrangement");
    const minReferral = searchParams.get("minReferral");
    const sort = searchParams.get("sort") || "newest"; // priority | newest | most_pay

    const where: any = {
      status: "ACTIVE",
    };

    if (category) {
      where.category = category;
    }
    if (domain) {
      where.domain = { contains: domain, mode: "insensitive" };
    }
    if (country) {
      where.allowedCountries = { has: country };
    }
    if (workArrangement && workArrangement !== "ALL") {
      where.remoteType = workArrangement;
    }
    if (minReferral) {
      const minRefNum = parseFloat(minReferral);
      if (!isNaN(minRefNum)) {
        where.referralBountyCents = { gte: minRefNum * 100 };
      }
    }
    if (q) {
      const qSearch = {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { domain: { contains: q, mode: "insensitive" } },
        ],
      };
      if (where.OR) {
        where.AND = [{ OR: where.OR }, qSearch];
        delete where.OR;
      } else {
        where.OR = qSearch.OR;
      }
    }

    let orderBy: any = { createdAt: "desc" };
    if (sort === "priority") {
      orderBy = { priorityScore: "desc" };
    } else if (sort === "most_pay") {
      orderBy = { hourlyRateMax: "desc" };
    }

    const jobs = await prisma.job.findMany({
      where,
      include: {
        company: { select: { id: true, name: true, logoUrl: true } },
        _count: {
          select: {
            applications: true,
          },
        },
      },
      orderBy,
    });

    // Compute recentHiresCount (count of accepted offers or active contracts or accepted applications) for each job
    const listings = await Promise.all(
      jobs.map(async (job: any) => {
        const recentHiresCount = await prisma.offer.count({
          where: { jobId: job.id, status: "ACCEPTED" },
        });

        return {
          id: job.id,
          title: job.title,
          description: job.description,
          category: job.category,
          domain: job.domain,
          hourlyRateMin: job.hourlyRateMin,
          hourlyRateMax: job.hourlyRateMax,
          flatRate: job.flatRate,
          referralBountyCents: job.referralBountyCents,
          allowedCountries: job.allowedCountries,
          stepCount: job.stepCount || 3,
          recentHiresCount,
          company: job.company,
          createdAt: job.createdAt,
        };
      })
    );

    return NextResponse.json({ listings });
  } catch (error: any) {
    console.error("Explore listings GET error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = quickStartSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { fullName, email, linkedinUrl, jobId } = validation.data;

    // Verify job exists
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { id: true, recruiterId: true },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    // Safely handle missing recruiter or passive profile creation
    let recruiterId = job.recruiterId;
    if (!recruiterId) {
      const defaultRecruiter = await prisma.recruiter.findFirst();
      recruiterId = defaultRecruiter ? defaultRecruiter.id : null;
    }

    if (recruiterId) {
      await prisma.passiveProfile.upsert({
        where: { email },
        update: {
          fullName,
          linkedinUrl: linkedinUrl || null,
          updatedAt: new Date(),
        },
        create: {
          email,
          fullName,
          linkedinUrl: linkedinUrl || null,
          recruiterId,
          source: "QUICK_START",
        },
      }).catch((e: unknown) => {
        console.warn("PassiveProfile upsert warning:", e);
      });
    }

    // Also create application record if candidate exists or create a basic candidate lead
    let candidate = await prisma.candidate.findUnique({ where: { email } });
    if (!candidate) {
      candidate = await prisma.candidate.create({
        data: {
          email,
          fullName,
          linkedinUrl: linkedinUrl || null,
          onboardingStatus: "PENDING",
          onboardingCompleted: false,
        },
      });
    }

    // Create application if not already applied
    const existingApp = await prisma.application.findFirst({
      where: { candidateId: candidate.id, jobId },
    });

    if (!existingApp) {
      await prisma.application.create({
        data: {
          candidateId: candidate.id,
          jobId,
          status: "APPLIED",
        },
      });
    }

    return NextResponse.json({
      ok: true,
      nextStep: "/candidate/onboarding",
    });
  } catch (error: any) {
    console.error("Quick start application POST error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
