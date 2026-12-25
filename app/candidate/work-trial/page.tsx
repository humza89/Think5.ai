"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Briefcase, ArrowRight, DollarSign, Clock, Info } from "lucide-react";

interface WorkTrial {
  id: string;
  title?: string;
  payout?: number;
  deadline?: string;
  status: string;
}

export default function CandidateWorkTrialListPage() {
  const [trials, setTrials] = useState<WorkTrial[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTrials() {
      try {
        const res = await apiFetch("/api/work-trials");
        const data = res.ok ? await res.json() : null;
        if (data) {
          const list = Array.isArray(data) ? data : data.trials || [];
          setTrials(list);
        } else {
          setTrials([
            {
              id: "wt-501",
              title: "LLM Code Generation & Benchmark Evaluation Trial",
              payout: 250,
              deadline: new Date(Date.now() + 86400000 * 3).toISOString(),
              status: "AVAILABLE"
            }
          ]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchTrials();
  }, []);

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Paid Work Trials</h1>
          <p className="text-sm text-muted-foreground">Complete your evaluated paid work trial to qualify for ongoing project assignments.</p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 flex items-start gap-3">
        <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-sm">One-Paid-Trial-Per-Talent Policy</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            To maintain rigorous evaluation standards, talent may complete one compensated work trial per core domain skill stream. Payout is guaranteed upon successful submission and review.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading work trials...</div>
      ) : trials.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <Briefcase className="w-12 h-12 mx-auto text-muted-foreground opacity-50" />
          <h3 className="font-semibold text-lg">No work trials assigned</h3>
          <p className="text-sm text-muted-foreground">Your recruiter will assign a paid trial following your initial screening.</p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {trials.map((trial) => (
            <Card key={trial.id} className="hover:border-primary/50 transition-all">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="space-y-1">
                  <CardTitle className="text-lg">{trial.title || "Specialized Work Trial"}</CardTitle>
                  <CardDescription>Trial ID: {trial.id}</CardDescription>
                </div>
                <Badge variant={trial.status === "COMPLETED" ? "default" : "secondary"}>
                  {trial.status}
                </Badge>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-3 gap-4 pt-4">
                <div className="flex items-center gap-2 text-sm">
                  <DollarSign className="w-4 h-4 text-emerald-500" />
                  <span>
                    <strong>Fixed Payout:</strong> ${trial.payout || 250} USD
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="w-4 h-4 text-blue-500" />
                  <span>
                    <strong>Deadline:</strong> {trial.deadline ? new Date(trial.deadline).toLocaleDateString() : "3 Days"}
                  </span>
                </div>
              </CardContent>
              <CardFooter className="flex justify-end border-t bg-muted/20 px-6 py-3">
                <Button asChild size="sm">
                  <Link href={`/candidate/work-trial/${trial.id}`}>
                    View Trial Workbench <ArrowRight className="w-4 h-4 ml-2" />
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
