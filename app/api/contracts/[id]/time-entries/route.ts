import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const timeEntrySchema = z.object({
  activeMinutes: z.number().int().positive(),
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime(),
  notes: z.string().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { user, profile } = await getAuthenticatedUser();

    // Verify contract access
    const contract = await prisma.contract.findUnique({
      where: { id },
      include: {
        candidate: { select: { email: true } },
        company: { select: { id: true } },
      },
    });

    if (!contract) {
      return NextResponse.json({ error: "Contract not found" }, { status: 404 });
    }

    if (profile.role === "candidate") {
      if (contract.candidate.email !== profile.email) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else if (profile.role !== "recruiter" && profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const timeEntries = await prisma.timeEntry.findMany({
      where: { contractId: id },
      orderBy: { startedAt: "desc" },
    });

    return NextResponse.json({ timeEntries });
  } catch (error: any) {
    console.error("TimeEntries GET error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { profile } = await getAuthenticatedUser();

    if (profile.role !== "candidate") {
      return NextResponse.json({ error: "Only candidates can log time entries" }, { status: 403 });
    }

    const candidate = await prisma.candidate.findFirst({
      where: { email: profile.email },
    });
    if (!candidate) {
      return NextResponse.json({ error: "Candidate record not found" }, { status: 404 });
    }

    const contract = await prisma.contract.findUnique({
      where: { id },
    });

    if (!contract || contract.candidateId !== candidate.id || contract.status !== "ACTIVE") {
      return NextResponse.json({ error: "Active contract not found" }, { status: 404 });
    }

    const body = await request.json();
    const validation = timeEntrySchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { activeMinutes, startedAt, endedAt, notes } = validation.data;

    const timeEntry = await prisma.timeEntry.create({
      data: {
        contractId: id,
        startedAt: new Date(startedAt),
        endedAt: new Date(endedAt),
        activeMinutes,
        notes,
        source: "WEB",
        status: "SUBMITTED",
      },
    });

    return NextResponse.json({
      success: true,
      timeEntry,
    });
  } catch (error: any) {
    console.error("TimeEntries POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}