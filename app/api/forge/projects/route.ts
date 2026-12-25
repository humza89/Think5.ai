import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createProjectSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  domain: z.string().optional().default("general"),
  rubric: z.record(z.string(), z.any()).optional(),
  tasks: z.array(z.record(z.string(), z.any())).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const projects = await prisma.dataProject.findMany({
      include: {
        evaluationRubrics: true,
        taskBatches: {
          include: { taskItems: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ dataProjects: projects });
  } catch (error: any) {
    console.error("Forge projects GET error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { profile } = await getAuthenticatedUser();
    if (profile.role !== "recruiter" && profile.role !== "admin") {
      return NextResponse.json({ error: "Recruiter or admin access required" }, { status: 403 });
    }

    const body = await request.json();
    const validation = createProjectSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: validation.error.format() }, { status: 400 });
    }

    const { title, description, domain, rubric, tasks } = validation.data;

    const project = await prisma.dataProject.create({
      data: {
        title,
        description,
        domain,
      },
    });

    let evaluationRubric = null;
    if (rubric) {
      evaluationRubric = await prisma.evaluationRubric.create({
        data: {
          projectId: project.id,
          criteria: rubric,
        },
      });
    }

    let taskBatch = null;
    if (tasks && tasks.length > 0) {
      taskBatch = await prisma.taskBatch.create({
        data: {
          projectId: project.id,
          title: `${title} - Initial Batch`,
          taskItems: {
            create: tasks.map((t: any) => ({
              prompt: t.prompt || t.title || "Task item",
              expectedOutput: t.expectedOutput || null,
              isGoldSet: Boolean(t.isGoldSet),
              goldExpected: t.goldExpected || null,
            })),
          },
        },
        include: { taskItems: true },
      });
    }

    return NextResponse.json({
      success: true,
      dataProject: project,
      evaluationRubric,
      taskBatch,
    });
  } catch (error: any) {
    console.error("Forge projects POST error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status });
  }
}
