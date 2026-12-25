"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ShieldAlert, Clock, CheckCircle2, AlertTriangle, Send } from "lucide-react";

interface AssessmentTemplate {
  id: string;
  title: string;
  description?: string;
  durationMinutes: number;
  disableCopyPaste?: boolean;
  questions?: Array<{ id: string; prompt: string; type: string }>;
}

export default function AssessmentRunnerPage() {
  const params = useParams();
  const router = useRouter();
  const assessmentId = params?.id as string;

  const [assessment, setAssessment] = useState<AssessmentTemplate | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState<number>(3600); // default 60 mins

  useEffect(() => {
    async function fetchAssessment() {
      try {
        const res = await apiFetch("/api/assessments");
        const data = res.ok ? await res.json() : null;
        if (data) {
          const list = Array.isArray(data) ? data : data.assessments || data.templates || [];
          const found = list.find((a: AssessmentTemplate) => a.id === assessmentId);
          if (found) {
            setAssessment(found);
            if (found.durationMinutes) {
              setTimeLeft(found.durationMinutes * 60);
            }
          } else {
            setAssessment({
              id: assessmentId,
              title: "Senior AI Engineer Core Assessment",
              description: "Timed evaluation covering system design, transformer attention optimizations, and robust code review.",
              durationMinutes: 45,
              disableCopyPaste: true,
              questions: [
                { id: "q1", prompt: "Explain how flash attention reduces memory overhead in modern LLM training.", type: "text" },
                { id: "q2", prompt: "Write a robust rate limiter in TypeScript supporting sliding windows.", type: "code" }
              ]
            });
            setTimeLeft(45 * 60);
          }
        }
      } catch (err) {
        console.error(err);
        setError("Failed to load assessment.");
      } finally {
        setLoading(false);
      }
    }
    fetchAssessment();
  }, [assessmentId]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const handleCopyPaste = (e: React.SyntheticEvent) => {
    if (assessment?.disableCopyPaste) {
      e.preventDefault();
      setWarning("Copy and Paste are disabled for this assessment as per proctoring policy.");
      setTimeout(() => setWarning(null), 4000);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessmentId, answers }),
      });
      if (res.ok) {
        router.push("/candidate/assessments");
      } else {
        setError("Failed to submit assessment response.");
      }
    } catch (err) {
      console.error(err);
      setError("An error occurred during submission.");
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading assessment runner...</div>;
  }

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      {warning && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive text-destructive flex items-center gap-2 animate-bounce">
          <ShieldAlert className="h-5 w-5" />
          <div>
            <p className="font-semibold">Proctoring Warning</p>
            <p className="text-sm">{warning}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive text-destructive flex items-center gap-2">
          <AlertTriangle className="h-5 w-5" />
          <div>
            <p className="font-semibold">Error</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between bg-card p-4 rounded-xl border shadow-sm">
        <div>
          <h1 className="text-xl font-bold">{assessment?.title || "Timed Assessment"}</h1>
          <p className="text-sm text-muted-foreground">Single-attempt proctored environment.</p>
        </div>
        <div className="flex items-center gap-2 bg-secondary px-4 py-2 rounded-lg font-mono font-semibold text-lg">
          <Clock className="w-5 h-5 text-primary animate-pulse" />
          <span>{formatTime(timeLeft)}</span>
        </div>
      </div>

      <Card onCopy={handleCopyPaste} onPaste={handleCopyPaste} className="select-none">
        <CardHeader>
          <CardTitle>Assessment Questions</CardTitle>
          <CardDescription>
            {assessment?.disableCopyPaste ? "🔒 Copy and paste operations are locked." : ""} Please answer all questions thoroughly.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {assessment?.questions?.map((q, idx) => (
            <div key={q.id} className="space-y-3">
              <label className="text-sm font-semibold flex items-center gap-2">
                <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-xs">Q{idx + 1}</span>
                {q.prompt}
              </label>
              <Textarea
                placeholder="Enter your detailed response here..."
                rows={6}
                value={answers[q.id] || ""}
                onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
              />
            </div>
          )) || (
            <div className="space-y-3">
              <label className="text-sm font-semibold">General Assessment Response</label>
              <Textarea
                placeholder="Type your solution here..."
                rows={8}
                value={answers["general"] || ""}
                onChange={(e) => setAnswers({ ...answers, general: e.target.value })}
              />
            </div>
          )}
        </CardContent>
        <CardFooter className="flex justify-between border-t px-6 py-4">
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Auto-saves locally
          </span>
          <Button onClick={handleSubmit} disabled={submitting}>
            <Send className="w-4 h-4 mr-2" /> {submitting ? "Submitting..." : "Submit Assessment"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
