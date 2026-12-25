"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Cpu, CheckCircle2, AlertTriangle, Send, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface TaskItem {
  id: string;
  prompt: string;
  response: string;
  criteria: Array<{ id: string; name: string }>;
}

export default function CandidateForgeWorkbenchPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.projectId as string;

  const [task, setTask] = useState<TaskItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [scores, setScores] = useState<Record<string, number>>({ c1: 4, c2: 5, c3: 4 });
  const [rationale, setRationale] = useState("");

  useEffect(() => {
    async function fetchTask() {
      try {
        const res = await apiFetch("/api/forge/projects");
        const data = res.ok ? await res.json() : null;
        if (data) {
          setTask({
            id: "task-101",
            prompt: "Design a high-throughput, lock-free ring buffer in C++20 supporting multi-producer multi-consumer threads.",
            response: "Here is the implementation of a lock-free MPMC ring buffer using atomic operations and acquire-release memory ordering...",
            criteria: [
              { id: "c1", name: "Logical Soundness & Thread Safety" },
              { id: "c2", name: "Code Correctness & Modern C++ Idioms" },
              { id: "c3", name: "Rationale & Explanation Clarity" }
            ]
          });
        }
      } catch (err) {
        console.error(err);
        setError("Failed to load task.");
      } finally {
        setLoading(false);
      }
    }
    fetchTask();
  }, [projectId]);

  const handleSubmitTask = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch("/api/forge/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, taskId: task?.id, scores, rationale }),
      });

      if (res.ok) {
        setSuccess("Task submission successfully recorded in Enterprise Forge.");
        setTimeout(() => router.push("/candidate/forge"), 2000);
      } else {
        setError("Failed to submit Forge task.");
      }
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading Forge task workbench...</div>;
  }

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/candidate/forge`}>
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Project List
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

      {success && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <div>
            <p className="font-semibold">Success</p>
            <p className="text-sm">{success}</p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between bg-card p-4 rounded-xl border shadow-sm">
        <div className="flex items-center gap-2">
          <Cpu className="w-6 h-6 text-purple-600" />
          <div>
            <h1 className="text-xl font-bold">Expert Tasking & Rubric Grading Workbench</h1>
            <p className="text-sm text-muted-foreground">Project ID: {projectId}</p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Task Prompt</CardTitle>
          <CardDescription>Review the original prompt given to the model.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="p-4 rounded-lg bg-muted/50 border font-mono text-sm">
            {task?.prompt}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Model Response to Evaluate</CardTitle>
          <CardDescription>Examine the generated output for correctness and adherence.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="p-4 rounded-lg bg-secondary/30 border font-mono text-sm whitespace-pre-line max-h-60 overflow-y-auto">
            {task?.response}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rubric Evaluation Scores</CardTitle>
          <CardDescription>Rate the response on a scale from 1 (poor) to 5 (flawless).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {task?.criteria?.map((criterion) => {
            const val = scores[criterion.id] || 3;
            return (
              <div key={criterion.id} className="space-y-2">
                <div className="flex justify-between text-sm font-semibold">
                  <span>{criterion.name}</span>
                  <span className="text-primary font-mono">{val} / 5</span>
                </div>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Button
                      key={n}
                      type="button"
                      variant={val === n ? "default" : "outline"}
                      className="flex-1"
                      onClick={() => setScores({ ...scores, [criterion.id]: n })}
                    >
                      {n}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="space-y-2 pt-4 border-t">
            <label className="text-sm font-semibold">Expert Rationale & Feedback</label>
            <Textarea
              placeholder="Provide a detailed rationale supporting your rubric scores and highlighting any flaws..."
              rows={5}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
            />
          </div>
        </CardContent>
        <CardFooter className="flex justify-end border-t px-6 py-4">
          <Button onClick={handleSubmitTask} disabled={submitting || !rationale}>
            <Send className="w-4 h-4 mr-2" /> {submitting ? "Submitting..." : "Submit Task Evaluation"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
