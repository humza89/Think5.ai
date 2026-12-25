import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import { z } from "zod";

const webhookPayloadSchema = z.object({
  externalEventId: z.string().min(1),
  contractId: z.string().min(1),
  startedAt: z.string().datetime(),
  endedAt: z.string().datetime(),
  activeMinutes: z.number().int().positive(),
  activityScore: z.number().min(0).max(100).optional(),
  vpnBlocked: z.boolean().optional().default(false),
  notes: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-time-tracker-signature");
    const webhookSecret = process.env.TIME_TRACKER_WEBHOOK_SECRET;

    if (webhookSecret) {
      if (!signature) {
        return NextResponse.json({ error: "Missing x-time-tracker-signature header" }, { status: 401 });
      }

      const computedSig = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");

      const sigBuffer = Buffer.from(signature, "utf-8");
      const computedBuffer = Buffer.from(computedSig, "utf-8");

      if (
        sigBuffer.length !== computedBuffer.length ||
        !crypto.timingSafeEqual(sigBuffer, computedBuffer)
      ) {
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
      }
    }

    let jsonBody;
    try {
      jsonBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const validation = webhookPayloadSchema.safeParse(jsonBody);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const {
      externalEventId,
      contractId,
      startedAt,
      endedAt,
      activeMinutes,
      activityScore,
      vpnBlocked,
      notes,
    } = validation.data;

    // Verify contract exists
    const contract = await prisma.contract.findUnique({
      where: { id: contractId },
    });

    if (!contract) {
      return NextResponse.json({ error: "Contract not found" }, { status: 404 });
    }

    // Upsert timeEntry by externalEventId
    const timeEntry = await prisma.timeEntry.upsert({
      where: { externalEventId },
      update: {
        startedAt: new Date(startedAt),
        endedAt: new Date(endedAt),
        activeMinutes,
        activityScore,
        vpnBlocked,
        notes,
        source: "INSIGHTFUL",
      },
      create: {
        contractId,
        externalEventId,
        startedAt: new Date(startedAt),
        endedAt: new Date(endedAt),
        activeMinutes,
        activityScore,
        vpnBlocked,
        notes,
        source: "INSIGHTFUL",
        status: "SUBMITTED",
      },
    });

    return NextResponse.json({
      success: true,
      timeEntry,
    });
  } catch (error: any) {
    console.error("Time tracker webhook POST error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}