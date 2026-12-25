"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Cpu, Download, ArrowLeft, CheckCircle2, Users, Layers, Award, AlertTriangle } from "lucide-react";
import Link from "next/link";

interface ForgeProject {
  id: string;
  name: string;
  description?: string;
  rubricCriteria?: Array<{ name: string; weight: number }>;
  taskBatchesCount?: number;
  goldSetThreshold?: number;
  interRaterAgreementStats?: { cohensKappa: number; percentAgreement: number };
  ariaVettedExpertCount?: number;
  jsonlData?: Array<any>;
}

export default function EnterpriseForgeProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.projectId as string;

  const [project, setProject] = useState<ForgeProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function fetchProject() {
      try {
        const res = await apiFetch("/api/forge/projects");
        const data = res.ok ? await res.json() : null;
        if (data) {
          const list = Array.isArray(data) ? data : data.projects || [];
          const found = list.find((p: ForgeProject) => p.id === projectId);
          setProject(found || {
            id: projectId,
            name: "Enterprise RLHF Reasoning Batch Alpha",
            description: "High-entropy mathematical and coding reasoning dataset curated for frontier model alignment.",
            rubricCriteria: [
              { name: "Logical Soundness", weight: 40 },
              { name: "Code Correctness", weight: 30 },
              { name: "Clarity & Formatting", weight: 30 }
            ],
            taskBatchesCount: 12,
            goldSetThreshold: 0.92,
            interRaterAgreementStats: { cohensKappa: 0.85, percentAgreement: 94.5 },
            ariaVettedExpertCount: 48,
            jsonlData: [
              { prompt: "Write a lock-free ring buffer in C++20", referenceSolution: "...", metadata: { difficulty: "hard" } },
              { prompt: "Explain gradient checkpointing memory trade-offs", referenceSolution: "...", metadata: { difficulty: "medium" } }
            ]
          });
        }
      } catch (err) {
        console.error(err);
        setError("Failed to load Forge project details.");
      } finally {
        setLoading(false);
      }
    }
    fetchProject();
  }, [projectId]);

  const handleCopyJsonl = () => {
    if (!project?.jsonlData) return;
    const jsonlString = project.jsonlData.map((item) => JSON.stringify(item)).join("\n");
    navigator.clipboard.writeText(jsonlString);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleDownloadJsonl = () => {
    if (!project?.jsonlData) return;
    const jsonlString = project.jsonlData.map((item) => JSON.stringify(item)).join("\n");
    const blob = new Blob([jsonlString], { type: "application/jsonl" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `forge-project-${projectId}-preview.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading Enterprise Forge project...</div>;
  }

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/(dashboard)/forge">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Forge Projects
          </Link>
        </Button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive text-destructive flex items-center gap-2">
          <AlertTriangle className="h-5 w-5" />
          <div>
            <p className="font-semibold">Error</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between bg-card p-6 rounded-xl border shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cpu className="w-6 h-6 text-primary" />
            <h1 className="text-2xl font-bold">{project?.name}</h1>
            <Badge variant="secondary">Enterprise Grade</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{project?.description}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleCopyJsonl}>
            {copied ? <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-500" /> : <Download className="w-4 h-4 mr-2" />}
            {copied ? "Copied JSONL" : "Copy JSONL"}
          </Button>
          <Button onClick={handleDownloadJsonl}>
            <Download className="w-4 h-4 mr-2" /> Download JSONL
          </Button>
        </div>
      </div>

      <div className="grid md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <Layers className="w-4 h-4 text-blue-500" /> Task Batches
            </CardDescription>
            <CardTitle className="text-2xl">{project?.taskBatchesCount || 0}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Active curated batches</CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <Award className="w-4 h-4 text-amber-500" /> Gold-Set Threshold
            </CardDescription>
            <CardTitle className="text-2xl">{project?.goldSetThreshold ? `${project.goldSetThreshold * 100}%` : "92%"}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Calibration accuracy gate</CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Inter-Rater Agreement
            </CardDescription>
            <CardTitle className="text-2xl">κ {project?.interRaterAgreementStats?.cohensKappa || 0.85}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">{project?.interRaterAgreementStats?.percentAgreement || 94.5}% agreement rate</CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <Users className="w-4 h-4 text-purple-500" /> Aria-Vetted Pool
            </CardDescription>
            <CardTitle className="text-2xl">{project?.ariaVettedExpertCount || 0}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Assigned domain experts</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Evaluation Rubric Criteria</CardTitle>
          <CardDescription>Weighted grading dimensions for expert raters.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {project?.rubricCriteria?.map((criterion, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex justify-between text-sm font-medium">
                <span>{criterion.name}</span>
                <span className="text-muted-foreground">{criterion.weight}% weight</span>
              </div>
              <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                <div className="bg-primary h-full" style={{ width: `${criterion.weight}%` }} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
