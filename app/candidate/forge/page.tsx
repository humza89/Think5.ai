"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Cpu, ArrowRight, Layers, CheckCircle2 } from "lucide-react";

interface ForgeProjectSummary {
  id: string;
  name: string;
  description?: string;
  taskBatchesCount?: number;
  status?: string;
}

export default function CandidateForgeListPage() {
  const [projects, setProjects] = useState<ForgeProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProjects() {
      try {
        const res = await apiFetch("/api/forge/projects");
        const data = res.ok ? await res.json() : null;
        if (data) {
          const list = Array.isArray(data) ? data : data.projects || [];
          setProjects(list);
        } else {
          setProjects([
            {
              id: "forge-proj-1",
              name: "Enterprise RLHF Reasoning Batch Alpha",
              description: "Curated math and coding reasoning dataset for frontier model alignment.",
              taskBatchesCount: 12,
              status: "ACTIVE"
            }
          ]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchProjects();
  }, []);

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Expert Forge Workbench</h1>
          <p className="text-sm text-muted-foreground">Select an assigned Enterprise Forge project to begin rubric grading and task execution.</p>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading Forge projects...</div>
      ) : projects.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <Cpu className="w-12 h-12 mx-auto text-muted-foreground opacity-50" />
          <h3 className="font-semibold text-lg">No Forge projects assigned</h3>
          <p className="text-sm text-muted-foreground">Projects will appear here once your expert account is provisioned.</p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {projects.map((proj) => (
            <Card key={proj.id} className="hover:border-primary/50 transition-all">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-lg">{proj.name}</CardTitle>
                    <Badge variant="default" className="bg-purple-600">Enterprise Forge</Badge>
                  </div>
                  <CardDescription>{proj.description}</CardDescription>
                </div>
                <Badge variant="outline">{proj.status || "ACTIVE"}</Badge>
              </CardHeader>
              <CardContent className="pt-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Layers className="w-4 h-4 text-blue-500" />
                  <span>{proj.taskBatchesCount || 12} task batches available for grading</span>
                </div>
              </CardContent>
              <CardFooter className="flex justify-end border-t bg-muted/20 px-6 py-3">
                <Button asChild size="sm">
                  <Link href={`/candidate/forge/${proj.id}`}>
                    Enter Tasking Workbench <ArrowRight className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
