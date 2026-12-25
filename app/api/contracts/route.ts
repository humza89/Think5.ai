import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createEntrySchema = z.object({
  contractId: z.string().min(1),
  type: z.enum(["TIME_ENTRY", "DELIVERABLE"]),
  hours: z.number().optional(),
  description: z.string().min(1),
  deliverableUrl: z.string().url().optional().or(z.literal("")),
});

const patchContractSchema = z.object({
  entryId: z.string().min(1),
  entryType: z.enum(["TIME_ENTRY", "DELIVERABLE"]),
  status: z.enum(["APPROVED", "DISPUTED"]),
});

export async function GET(request: NextRequest) {
  try {
    const { user, profile } = await getAuthenticatedUser();

    let contracts = [];
    if (profile.role === "candidate") {
      const candidate = await prisma.candidate.findFirst({
        where: { email: profile.email },
      });
      if (candidate) {
        contracts = await prisma.contract.findMany({
          where: { candidateId: candidate.id },
          include: {
            timeEntries: true,
            deliverables: true,
            job: { select: { id: true, title: true } },
          },
        });
      }
    } else if (profile.role === "recruiter" || profile.role === "admin") {
      const recruiter = await prisma.recruiter.findFirst({
        where: { supabaseUserId: user.id },
      });
      if (recruiter) {
        contracts = await prisma.contract.findMany({
          where: { job: { recruiterId: recruiter.id } },
          include: {
            timeEntries: true,
            deliverables: true,
            candidate: { select: { id: true, fullName: true, email: true } },
            job: { select: { id: true, title: true } },
          },
        });
      } else {
        contracts = await prisma.contract.findMany({
          include: {
            timeEntries: true,
            deliverables: true,
            candidate: { select: { id: true, fullName: true, email: true } },
            job: { select: { id: true, title: true } },
          },
        });
      }
    }

    return NextResponse.json({ contracts });
  } catch (error: any) {
    console.error("Contracts GET error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { profile } = await getAuthenticatedUser();
    if (profile.role !== "candidate") {
      return NextResponse.json({ error: "Only candidates can log time entries or deliverables" }, { status: 403 });
    }

    const candidate = await prisma.candidate.findFirst({
      where: { email: profile.email },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Candidate record not found" }, { status: 404 });
    }

    const body = await request.json();
    const validation = createEntrySchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { contractId, type, hours, description, deliverableUrl } = validation.data;

    const contract = await prisma.contract.findUnique({
      where: { id: contractId },
    });
    if (!contract || contract.candidateId !== candidate.id || contract.status !== "ACTIVE") {
      return NextResponse.json({ error: "Active contract not found" }, { status: 404 });
    }

    let createdRecord = null;
    if (type === "TIME_ENTRY") {
      createdRecord = await prisma.timeEntry.create({
        data: {
          contractId,
          hours: hours || 1,
          description,
          status: "PENDING",
        },
      });
    } else {
      createdRecord = await prisma.deliverableSubmission.create({
        data: {
          contractId,
          description,
          deliverableUrl: deliverableUrl || "",
          status: "PENDING",
        },
      });
    }

    return NextResponse.json({
      success: true,
      entry: createdRecord,
    });
  } catch (error: any) {
    console.error("Contracts POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { profile } = await getAuthenticatedUser();
    if (profile.role !== "recruiter" && profile.role !== "admin") {
      return NextResponse.json({ error: "Recruiter or admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const validation = patchContractSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { entryId, entryType, status } = validation.data;

    let updatedEntry = null;
    if (entryType === "TIME_ENTRY") {
      updatedEntry = await prisma.timeEntry.update({
        where: { id: entryId },
        data: { status },
      });
    } else {
      updatedEntry = await prisma.deliverableSubmission.update({
        where: { id: entryId },
        data: { status },
      });
    }

    return NextResponse.json({
      success: true,
      entry: updatedEntry,
    });
  } catch (error: any) {
    console.error("Contracts PATCH error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
