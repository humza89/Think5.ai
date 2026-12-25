import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { rankShortlistForBrief } from "@/lib/matching-engine";
import { parseNaturalLanguageBrief } from "@/lib/sourcing/brief-parser";
import { z } from "zod";

const shortlistSchema = z.object({
  brief: z.string().min(1),
  limit: z.number().optional().default(10),
});

export async function POST(request: NextRequest) {
  try {
    const { profile } = await getAuthenticatedUser();
    if (profile.role !== "recruiter" && profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden: recruiter or admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const validation = shortlistSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { brief, limit } = validation.data;

    const parsedBrief = parseNaturalLanguageBrief(brief);
    const result = await rankShortlistForBrief(brief, { limit });

    return NextResponse.json({
      parsedBrief,
      shortlist: result,
    });
  } catch (error: any) {
    console.error("Shortlist search POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
