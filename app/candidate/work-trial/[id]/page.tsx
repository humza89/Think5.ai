"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Briefcase, DollarSign, Clock, CheckCircle2, AlertTriangle, Send, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface WorkTrialDetail {
  id: string;
  title?: string;
  instructions?: string;
  payout?: number;
  deadline?: string;
  status?: string;
}

export default function WorkTrialDetailPage() {
  const params = useParams();
  const router = useRouter();
  const trialId = params?.id as string;

  const [trial, setTrial] = useState<WorkTrialDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [deliverableUrl, setDeliverableUrl] = useState("");
  const [deliverableNotes, setDeliverableNotes] = useState("");

  useEffect(() => {
    async function fetchTrial() {
      try {
        const res = await apiFetch("/api/work-trials");
        const data = res.ok ? await res.json() : null;
        if (data) {
          const list = Array.isArray(data) ? data : data.trials || [];
          const found = list.find((t: WorkTrialDetail) => t.id === trialId);
          setTrial(found || {
            id: trialId,
            title: "LLM Code Generation & Benchmark Evaluation Trial",
            instructions: "Your task is to annotate 15 complex coding prompts, formulate test cases, and grade LLM outputs according to our precision rubrics. Submit your GitHub pull request link or notebook artifact below.",
            payout: 250,
            deadline: new Date(Date.now() + 86400000 * 3).toISOString(),
            status: "ACCEPTED"
          });
        }
      } catch (err) {
        console.error(err);
        setError("Failed to fetch work trial details.");
      } finally {
        setLoading(false);
      }
    }
    fetchTrial();
  }, [trialId]);

  const handleAction = async (action: "ACCEPT" | "SUBMIT") => {
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, any> = { trialId, action };
      if (action === "SUBMIT") {
        payload.deliverableUrl = deliverableUrl;
        payload.deliverableNotes = deliverableNotes;
      }

      const res = await apiFetch("/api/work-trials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        if (action === "ACCEPT") {
          setSuccess("Work trial accepted successfully. You may now begin your assignment.");
          setTrial((prev) => prev ? { ...prev, status: "IN_PROGRESS" } : prev);
        } else {
          setSuccess("Deliverable submitted successfully for expert review and payout release.");
          setTimeout(() => router.push("/candidate/work-trial"), 2000);
        }
      } else {
        setError("Failed to process action.");
      }
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading work trial workbench...</div>;
  }

  return (
    <div className="container max-w-3xl py-8 space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/candidate/work-trial">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Work Trials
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

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl flex items-center gap-2">
              <Briefcase className="w-6 h-6 text-primary" /> {trial?.title}
            </CardTitle>
            <span className="text-xs font-mono bg-secondary px-2 py-1 rounded">Status: {trial?.status || "AVAILABLE"}</span>
          </div>
          <CardDescription>One-Paid-Trial-Per-Talent compensated evaluation benchmark.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl border">
            <div className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-emerald-500" />
              <div>
                <p className="text-xs text-muted-foreground">Fixed Payout</p>
                <p className="font-semibold text-lg">${trial?.payout || 250} USD</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-500" />
              <div>
                <p className="text-xs text-muted-foreground">Submission Deadline</p>
                <p className="font-semibold text-sm">{trial?.deadline ? new Date(trial.deadline).toLocaleString() : "3 Days from acceptance"}</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Trial Instructions & Guidelines</h3>
            <div className="p-4 rounded-lg bg-secondary/30 border text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
              {trial?.instructions}
            </div>
          </div>

          {trial?.status === "AVAILABLE" ? (
            <div className="pt-4 border-t flex justify-end">
              <Button onClick={() => handleAction("ACCEPT")} disabled={submitting}>
                <CheckCircle2 className="w-4 h-4 mr-2" /> {submitting ? "Accepting..." : "Accept Paid Trial"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4 pt-4 border-t">
              <h3 className="text-sm font-semibold">Submit Deliverable</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground">Deliverable URL (GitHub, Notebook, or Document)</label>
                  <Input
                    placeholder="https://github.com/username/repo or artifact link"
                    value={deliverableUrl}
                    onChange={(e) => setDeliverableUrl(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Submission Notes & Rationale</label>
                  <Textarea
                    placeholder="Describe your implementation details and how you verified correctness..."
                    rows={4}
                    value={deliverableNotes}
                    onChange={(e) => setDeliverableNotes(e.target.value)}
                  />
                </div>
                <div className="flex justify-end pt-2">
                  <Button onClick={() => handleAction("SUBMIT")} disabled={submitting || !deliverableUrl}>
                    <Send className="w-4 h-4 mr-2" /> {submitting ? "Submitting..." : "Submit Deliverable for Payout"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
