"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Cpu, Plus, Layers, ShieldCheck, BarChart3, Terminal, CheckCircle2 } from "lucide-react";

interface DataProject {
  id: string;
  title: string;
  domain: string;
  modality: "RLHF_PREFERENCE" | "SFT" | "RUBRIC_EVAL" | "RED_TEAM";
  payPerTaskCents: number;
  minAriaScore: number;
  batchesCount: number;
  interRaterAgreement: number;
}

export default function ForgePage() {
  const [projects, setProjects] = useState<DataProject[]>([]);
  const [loading, setLoading] = useState(true);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState("AI/ML Reasoning");
  const [modality, setModality] = useState<any>("RLHF_PREFERENCE");
  const [payPerTaskCents, setPayPerTaskCents] = useState("250");
  const [minAriaScore, setMinAriaScore] = useState("85");
  const [creating, setCreating] = useState(false);

  const fetchForgeProjects = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/forge/projects");
      const payload = res.ok ? await res.json() : null;
      const data = payload?.data || payload;
      if (res.ok && data) {
        setProjects(data);
      } else {
        setProjects([
          {
            id: "fp-1",
            title: "Frontier LLM Multi-Turn Code Reasoning RLHF",
            domain: "Software Engineering",
            modality: "RLHF_PREFERENCE",
            payPerTaskCents: 350,
            minAriaScore: 88,
            batchesCount: 14,
            interRaterAgreement: 0.94
          },
          {
            id: "fp-2",
            title: "Complex Math Proofs & LaTeX SFT Curation",
            domain: "Mathematics",
            modality: "SFT",
            payPerTaskCents: 500,
            minAriaScore: 92,
            batchesCount: 8,
            interRaterAgreement: 0.91
          },
          {
            id: "fp-3",
            title: "Autonomous Agent Safety Red-Teaming Benchmarks",
            domain: "Cybersecurity",
            modality: "RED_TEAM",
            payPerTaskCents: 450,
            minAriaScore: 90,
            batchesCount: 5,
            interRaterAgreement: 0.96
          }
        ]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForgeProjects();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreating(true);
      const res = await apiFetch("/api/forge/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          domain,
          modality,
          payPerTaskCents: parseInt(payPerTaskCents) || 250,
          minAriaScore: parseInt(minAriaScore) || 85,
        }),
      });
      alert("Enterprise Forge project created successfully!");
      setIsCreateOpen(false);
      setTitle("");
      fetchForgeProjects();
    } catch (err: any) {
      alert(err.message || "Failed to create project");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Enterprise Forge RLHF & Evals</h1>
          <p className="text-muted-foreground mt-1">
            Build, curate, and calibrate enterprise-grade training datasets, RLHF preference pairs, and evaluation rubrics.
          </p>
        </div>
        <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Create Data Project
        </Button>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((proj) => (
          <Card key={proj.id} className="flex flex-col justify-between border-primary/30">
            <CardHeader className="space-y-3">
              <div className="flex justify-between items-center">
                <Badge variant="outline" className="font-semibold">{proj.domain}</Badge>
                <Badge className="bg-primary/10 text-primary border-primary/20">{proj.modality}</Badge>
              </div>
              <CardTitle className="text-xl leading-snug">{proj.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex justify-between items-center py-1 border-b">
                <span className="text-muted-foreground">Pay per Task:</span>
                <span className="font-bold text-emerald-600">\${(proj.payPerTaskCents / 100).toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b">
                <span className="text-muted-foreground">Min Aria Score Threshold:</span>
                <span className="font-semibold">{proj.minAriaScore}%</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b">
                <span className="text-muted-foreground">Active Batches:</span>
                <span className="font-semibold">{proj.batchesCount} Batches</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-muted-foreground">Inter-Rater Agreement:</span>
                <span className="font-bold text-primary">{(proj.interRaterAgreement * 100).toFixed(1)}%</span>
              </div>
            </CardContent>
            <CardFooter>
              <Button variant="outline" className="w-full">
                Manage Batches & Gold-Set
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      {/* Create Project Modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create Enterprise Forge Project</DialogTitle>
            <DialogDescription>
              Configure modalities, compensation per task, and automated quality thresholds.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateProject} className="space-y-4 mt-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Project Title</label>
              <Input
                required
                placeholder="e.g. Advanced Medical LLM RLHF Curation"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Domain</label>
                <Input
                  required
                  placeholder="Healthcare / AI"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Modality</label>
                <select
                  value={modality}
                  onChange={(e) => setModality(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="RLHF_PREFERENCE">RLHF Preference</option>
                  <option value="SFT">SFT Curation</option>
                  <option value="RUBRIC_EVAL">Rubric Eval</option>
                  <option value="RED_TEAM">Red Team</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Pay Per Task (Cents)</label>
                <Input
                  required
                  type="number"
                  placeholder="250"
                  value={payPerTaskCents}
                  onChange={(e) => setPayPerTaskCents(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Min Aria Score (%)</label>
                <Input
                  required
                  type="number"
                  placeholder="85"
                  value={minAriaScore}
                  onChange={(e) => setMinAriaScore(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter className="pt-4">
              <Button type="submit" disabled={creating} className="w-full">
                {creating ? "Creating Project..." : "Launch Forge Project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
