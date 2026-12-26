import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resolveAndAssert } from "@/lib/interview-credential";
import { getCodeRunner } from "@/lib/code-runner/providers";
import { CodeTestCase, SupportedLanguage } from "@/lib/contracts/code-runner";

const CodeRunPayloadSchema = z.object({
  accessToken: z.string().optional(),
  language: z.enum(["javascript", "typescript", "python"] as const),
  code: z.string().max(20000, "Code exceeds maximum length of 20,000 characters"),
  testCases: z.array(
    z.object({
      name: z.string(),
      expression: z.string(),
      expected: z.string(),
    })
  ).optional(),
  timeoutMs: z.number().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = CodeRunPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid code run payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const interview = await prisma.interview.findUnique({
      where: { id },
      select: { id: true, accessToken: true, accessTokenExpiresAt: true },
    });
    if (!interview) {
      return NextResponse.json({ error: "Interview not found" }, { status: 404 });
    }

    const auth = resolveAndAssert(request, id, interview, body);
    if (!auth.ok) {
      return auth.response;
    }

    const runner = getCodeRunner();
    const result = await runner.run({
      language: parsed.data.language as SupportedLanguage,
      code: parsed.data.code,
      testCases: parsed.data.testCases as CodeTestCase[] | undefined,
      timeoutMs: parsed.data.timeoutMs,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Code run API error:", error);
    return NextResponse.json({ error: "Failed to execute code" }, { status: 500 });
  }
}
