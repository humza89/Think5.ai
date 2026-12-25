import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { formatBatchAsJsonl } from "@/lib/forge/qa-engine";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await params;

    const batch = await prisma.taskBatch.findUnique({
      where: { id: batchId },
      include: {
        items: {
          include: {
            submissions: true,
          },
        },
      },
    });

    if (!batch) {
      return NextResponse.json({ error: "Task batch not found" }, { status: 404 });
    }

    const jsonlContent = formatBatchAsJsonl(batch.items);

    const exportUrl = `/api/forge/batches/${batchId}/export`;
    if (!batch.exportUrl) {
      await prisma.taskBatch.update({
        where: { id: batchId },
        data: { exportUrl },
      }).catch(() => {});
    }

    return new NextResponse(jsonlContent, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson",
        "Content-Disposition": `attachment; filename="batch-${batchId}.jsonl"`,
      },
    });
  } catch (error: any) {
    console.error("Failed to export batch JSONL:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
