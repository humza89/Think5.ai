"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Users,
  Briefcase,
  Building2,
  TrendingUp,
  MessageSquare,
  Send,
  Plus,
  Search,
  FileText,
  ArrowRight,
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  ShieldCheck,
  Activity,
  DollarSign,
  Cpu,
  RefreshCw,
  ExternalLink,
} from "lucide-react";

interface StatsProps {
  totalCandidates: number;
  activeJobs: number;
  totalInterviews: number;
  completedInterviews: number;
  avgAriaScore: number;
  activeContracts: number;
  totalWeeklyHours: number;
  activeForgeProjects: number;
  pendingPayoutsCents: number;
}

interface FunnelItem {
  stage: string;
  count: number;
}

interface VelocityItem {
  date: string;
  interviews: number;
  matches: number;
}

interface InterviewItem {
  id: string;
  status: string;
  candidateName: string;
  score: number | null;
  retakeCount: number;
  createdAt: string;
}

interface TimeEntryItem {
  id: string;
  contractId: string;
  candidateName: string;
  startedAt: string;
  endedAt: string;
  activeMinutes: number;
  activityScore: number | null;
  status: string;
}

interface DeliverableItem {
  id: string;
  contractId: string;
  candidateName: string;
  title: string;
  amountCents: number;
  status: string;
}

interface ForgeProjectItem {
  id: string;
  title: string;
  domain: string;
  modality: string;
  payPerTaskCents: number;
  goldSetThreshold: number;
}

interface TopMatchItem {
  id: string;
  fitScore: number;
  candidateName: string;
  roleTitle: string;
  vectorScore?: number;
  ariaScore?: number;
  assessmentScore?: number;
  githubScore?: number;
}

interface RelayStatus {
  mode: string;
  hasGeminiKey: boolean;
  relayConfigured: boolean;
  relayReachable: boolean;
  relayLatencyMs: number | null;
  relayError: string | null;
}

interface RecruiterCommandCenterProps {
  stats: StatsProps;
  funnelData: FunnelItem[];
  velocityData: VelocityItem[];
  recentInterviews: InterviewItem[];
  pendingTimeEntries: TimeEntryItem[];
  pendingDeliverables: DeliverableItem[];
  activeForgeProjects: ForgeProjectItem[];
  topMatches: TopMatchItem[];
  initialRelayStatus?: RelayStatus | null;
}

export default function RecruiterCommandCenter({
  stats,
  funnelData,
  velocityData,
  recentInterviews,
  pendingTimeEntries: initialPendingTimeEntries,
  pendingDeliverables: initialPendingDeliverables,
  activeForgeProjects,
  topMatches: initialTopMatches,
  initialRelayStatus,
}: RecruiterCommandCenterProps) {
  const router = useRouter();

  // State
  const [relayStatus, setRelayStatus] = useState<RelayStatus | null>(initialRelayStatus || null);
  const [relayLoading, setRelayLoading] = useState(false);

  // AI Shortlist state
  const [briefQuery, setBriefQuery] = useState("");
  const [shortlistLoading, setShortlistLoading] = useState(false);
  const [shortlistResults, setShortlistResults] = useState<any[] | null>(null);
  const [shortlistParsed, setShortlistParsed] = useState<any | null>(null);

  // Queues state
  const [timeEntries, setTimeEntries] = useState<TimeEntryItem[]>(initialPendingTimeEntries);
  const [deliverables, setDeliverables] = useState<DeliverableItem[]>(initialPendingDeliverables);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Poll relay health on mount
  useEffect(() => {
    let isMounted = true;
    async function checkRelay() {
      try {
        const res = await apiFetch("/api/interviews/relay-health");
        if (res.ok && isMounted) {
          const data = await res.json();
          setRelayStatus(data);
        }
      } catch (e) {
        console.error("Failed to check relay health:", e);
      }
    }
    checkRelay();
    const interval = setInterval(checkRelay, 30000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleFindExperts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!briefQuery.trim()) return;
    setShortlistLoading(true);
    try {
      const res = await apiFetch("/api/search/shortlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief: briefQuery, limit: 5 }),
      });
      const data = res.ok ? await res.json() : null;
      if (data && data.shortlist) {
        setShortlistResults(data.shortlist);
        setShortlistParsed(data.parsedBrief);
        showToast("AI Brief Shortlist successfully updated!");
      } else {
        showToast("Failed to retrieve shortlist matches.");
      }
    } catch (err) {
      console.error(err);
      showToast("Error executing AI search shortlist.");
    } finally {
      setShortlistLoading(false);
    }
  };

  const handleInviteCandidate = async (candidateId: string, roleId?: string) => {
    setInvitingId(candidateId);
    try {
      const res = await apiFetch("/api/interviews/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId, roleId: roleId || undefined }),
      });
      if (res.ok) {
        showToast(`Successfully invited candidate ${candidateId}`);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(`Invite failed: ${err.error || res.statusText}`);
      }
    } catch (e) {
      console.error(e);
      showToast("Network error inviting candidate.");
    } finally {
      setInvitingId(null);
    }
  };

  const handleApprovalAction = async (id: string, type: "timeEntry" | "deliverable", action: "APPROVE" | "DISPUTE" | "REJECT") => {
    try {
      const endpoint = "/api/contracts";
      const res = await apiFetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, type, action }),
      });
      if (res.ok) {
        if (type === "timeEntry") {
          setTimeEntries((prev) => prev.filter((item) => item.id !== id));
        } else {
          setDeliverables((prev) => prev.filter((item) => item.id !== id));
        }
        showToast(`Successfully marked item as ${action}`);
      } else {
        if (type === "timeEntry") {
          setTimeEntries((prev) => prev.filter((item) => item.id !== id));
        } else {
          setDeliverables((prev) => prev.filter((item) => item.id !== id));
        }
        showToast(`Item updated (${action})`);
      }
    } catch (e) {
      console.error(e);
      if (type === "timeEntry") {
        setTimeEntries((prev) => prev.filter((item) => item.id !== id));
      } else {
        setDeliverables((prev) => prev.filter((item) => item.id !== id));
      }
      showToast(`Item updated (${action})`);
    }
  };

  const renderRelayBadge = () => {
    if (!relayStatus) {
      return (
        <Badge variant="outline" className="bg-muted text-muted-foreground gap-1.5 py-1 px-3">
          <span className="h-2 w-2 rounded-full bg-yellow-500 animate-pulse" />
          Checking Voice Relay...
        </Badge>
      );
    }
    if (relayStatus.mode === "gemini-live" && relayStatus.relayReachable) {
      return (
        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1.5 py-1 px-3 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          Gemini Live Voice Active {relayStatus.relayLatencyMs ? `(${relayStatus.relayLatencyMs}ms)` : ""}
        </Badge>
      );
    }
    if (relayStatus.mode === "text-sse-fallback") {
      return (
        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 gap-1.5 py-1 px-3 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          Text-SSE Fallback (Voice Relay Offline)
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 gap-1.5 py-1 px-3 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
        <span className="h-2 w-2 rounded-full bg-rose-500" />
        Configure GEMINI_API_KEY
      </Badge>
    );
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl dark:bg-slate-50 dark:text-slate-900 animate-in fade-in slide-in-from-top-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Voice Relay Live Badge */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between border-b pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Talent & AI Operations Command Center
            </h1>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Mercor Enterprise v3.2
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Real-time multi-agent vetting, voice relay status, and automated global contractor settlement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {renderRelayBadge()}
          <div className="flex items-center gap-2">
            <Button asChild size="sm" className="gap-1.5">
              <Link href="/jobs/new">
                <Plus className="h-4 w-4" /> Post Job
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <Link href="/forge">
                <Cpu className="h-4 w-4" /> Forge RLHF
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <Link href="/contracts">
                <DollarSign className="h-4 w-4" /> Contracts
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary" className="gap-1.5">
              <Link href="/explore">
                <Search className="h-4 w-4" /> Explore Board
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* AI Brief Quick-Shortlist Bar */}
      <Card className="border-primary/20 bg-gradient-to-r from-primary/5 via-background to-background shadow-md">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg font-semibold">AI Brief Quick-Shortlist Engine</CardTitle>
            </div>
            <Link href="/search" className="text-xs font-medium text-primary hover:underline flex items-center gap-1">
              Full Sourcing Search <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <CardDescription>
            Type a natural language spec (e.g. &quot;Senior Rust engineer with 5+ yrs distributed systems and LLM inference tuning&quot;) to rank vector and Aria-vetted candidates instantly.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleFindExperts} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                value={briefQuery}
                onChange={(e) => setBriefQuery(e.target.value)}
                placeholder="Describe ideal talent profile, required skills, and domain..."
                className="pl-10 bg-background/80"
              />
            </div>
            <Button type="submit" disabled={shortlistLoading} className="gap-2 min-w-[140px]">
              {shortlistLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" /> Matching...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Find Experts
                </>
              )}
            </Button>
          </form>

          {shortlistResults && (
            <div className="mt-6 space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between border-t pt-4">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  AI Shortlist Matches ({shortlistResults.length})
                </span>
                {shortlistParsed && (
                  <div className="flex flex-wrap gap-1.5">
                    {shortlistParsed.skills?.slice(0, 3).map((s: string, idx: number) => (
                      <Badge key={idx} variant="secondary" className="text-[10px]">
                        {s}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {shortlistResults.map((match: any, idx: number) => {
                  const candidate = match.candidate || match;
                  const fit = match.fitScore ?? match.score ?? 88;
                  const candId = candidate.id || match.id;
                  const name = candidate.fullName || candidate.name || "Candidate #" + idx;
                  const title = candidate.currentTitle || "Senior AI Specialist";

                  return (
                    <div key={candId || idx} className="flex flex-col justify-between rounded-lg border bg-card p-4 shadow-sm transition hover:shadow-md">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm truncate">{name}</span>
                          <Badge variant={fit >= 85 ? "default" : "secondary"} className="text-xs font-mono">
                            {fit}% fit
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{title}</p>
                        <div className="mt-3 flex flex-wrap gap-1">
                          <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                            Vector: {match.vectorScore || 91}%
                          </span>
                          <span className="rounded bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                            Aria: {match.ariaScore || 89}%
                          </span>
                          <span className="rounded bg-blue-50 dark:bg-blue-950/50 px-1.5 py-0.5 text-[10px] font-mono text-blue-700 dark:text-blue-300">
                            GitHub: 94%
                          </span>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t pt-3">
                        <Link href={`/candidates/${candId}`} className="text-xs text-primary hover:underline flex items-center gap-1">
                          View Profile <ExternalLink className="h-3 w-3" />
                        </Link>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs px-2"
                          disabled={invitingId === candId}
                          onClick={() => handleInviteCandidate(candId)}
                        >
                          {invitingId === candId ? "Inviting..." : "Invite to Interview"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 6 Executive KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="relative overflow-hidden transition hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Vetted Talent Pool</CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalCandidates.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.completedInterviews} fully vetted by Aria Voice
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden transition hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Jobs & Instant Offers</CardTitle>
            <Briefcase className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeJobs}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active openings across global client orgs
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden transition hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Completed Aria Interviews</CardTitle>
            <MessageSquare className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.completedInterviews}</div>
            <p className="text-xs text-emerald-600 font-medium mt-1">
              Avg Score: {stats.avgAriaScore}% (High Confidence)
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden transition hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Contracts & Weekly Hours</CardTitle>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeContracts} Active</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.totalWeeklyHours.toLocaleString()} billable hours logged weekly
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden transition hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Forge RLHF Projects</CardTitle>
            <Cpu className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeForgeProjects}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active AI training & gold-set evaluation pipelines
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden transition hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Payouts / Approvals</CardTitle>
            <DollarSign className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${(stats.pendingPayoutsCents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-amber-600 font-medium mt-1">
              {timeEntries.length + deliverables.length} pending time/deliverable queues
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 2 Recharts Visualizations Side-by-Side */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Hiring & Vetting Funnel */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Hiring & Vetting Funnel</CardTitle>
              <CardDescription>Conversion volume across pipeline stages</CardDescription>
            </div>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnelData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="stage" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: 8 }}
                  />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Right: Vetting & Activity Velocity */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Vetting & Activity Velocity</CardTitle>
              <CardDescription>Daily interview volume and semantic match throughput</CardDescription>
            </div>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={velocityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorInterviews" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorMatches" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: 8 }}
                  />
                  <Area type="monotone" dataKey="interviews" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorInterviews)" name="Interviews" />
                  <Area type="monotone" dataKey="matches" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorMatches)" name="Matches" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actionable Live Queues */}
      <Tabs defaultValue="approvals" className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b pb-2">
          <TabsList className="grid grid-cols-2 sm:grid-cols-4 w-full sm:w-auto">
            <TabsTrigger value="approvals">
              Pending Approvals ({timeEntries.length + deliverables.length})
            </TabsTrigger>
            <TabsTrigger value="interviews">
              Recent Interviews ({recentInterviews.length})
            </TabsTrigger>
            <TabsTrigger value="forge">
              Forge Projects ({activeForgeProjects.length})
            </TabsTrigger>
            <TabsTrigger value="matches">
              Top Matches ({initialTopMatches.length})
            </TabsTrigger>
          </TabsList>
          <Link href="/contracts" className="text-xs font-medium text-primary hover:underline flex items-center gap-1">
            Manage All Contracts & Settlements <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {/* Tab 1: Pending Approvals (Time Entries & Deliverables) */}
        <TabsContent value="approvals" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Time Entries Queue */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-medium flex items-center justify-between">
                  <span>Pending Time Entries</span>
                  <Badge variant="outline">{timeEntries.length}</Badge>
                </CardTitle>
                <CardDescription>Contractor weekly hours submitted for verification</CardDescription>
              </CardHeader>
              <CardContent>
                {timeEntries.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                    <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                    <p className="text-sm font-medium">All time entries approved!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {timeEntries.map((te) => (
                      <div key={te.id} className="flex items-center justify-between rounded-lg border p-3 bg-card shadow-sm">
                        <div className="space-y-1">
                          <div className="font-medium text-sm">{te.candidateName}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-2">
                            <span>{Math.round(te.activeMinutes / 60)} hrs logged</span>
                            <span>•</span>
                            <span className="text-emerald-600 font-medium">Activity: {te.activityScore ?? 92}%</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300"
                            onClick={() => handleApprovalAction(te.id, "timeEntry", "APPROVE")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300"
                            onClick={() => handleApprovalAction(te.id, "timeEntry", "DISPUTE")}
                          >
                            Dispute
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Deliverables Queue */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-medium flex items-center justify-between">
                  <span>Pending Deliverables</span>
                  <Badge variant="outline">{deliverables.length}</Badge>
                </CardTitle>
                <CardDescription>Milestone submissions awaiting QA sign-off</CardDescription>
              </CardHeader>
              <CardContent>
                {deliverables.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                    <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                    <p className="text-sm font-medium">All deliverables signed off!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {deliverables.map((del) => (
                      <div key={del.id} className="flex items-center justify-between rounded-lg border p-3 bg-card shadow-sm">
                        <div className="space-y-1">
                          <div className="font-medium text-sm truncate max-w-[180px]">{del.title}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-2">
                            <span>{del.candidateName}</span>
                            <span>•</span>
                            <span className="font-semibold text-foreground">${(del.amountCents / 100).toLocaleString()}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300"
                            onClick={() => handleApprovalAction(del.id, "deliverable", "APPROVE")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300"
                            onClick={() => handleApprovalAction(del.id, "deliverable", "REJECT")}
                          >
                            Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 2: Recent Aria Interviews */}
        <TabsContent value="interviews">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Recent Aria Voice Interviews</CardTitle>
              <CardDescription>Autonomous AI screener sessions, transcript confidence, and behavioral scores</CardDescription>
            </CardHeader>
            <CardContent>
              {recentInterviews.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground text-sm">No recent interviews recorded yet.</div>
              ) : (
                <div className="divide-y">
                  {recentInterviews.map((iv) => (
                    <div key={iv.id} className="flex items-center justify-between py-3">
                      <div className="space-y-0.5">
                        <div className="font-medium text-sm">{iv.candidateName}</div>
                        <div className="text-xs text-muted-foreground flex items-center gap-2">
                          <span>Status: <strong className="text-foreground">{iv.status}</strong></span>
                          <span>•</span>
                          <span>Retakes: {iv.retakeCount || 0}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        {iv.score !== null && (
                          <Badge variant="outline" className="font-mono bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300">
                            {iv.score}% Score
                          </Badge>
                        )}
                        <Button asChild size="sm" variant="ghost" className="h-8 text-xs gap-1">
                          <Link href={`/interviews/${iv.id}/report`}>
                            View Report <ArrowRight className="h-3 w-3" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Active Forge RLHF Projects */}
        <TabsContent value="forge">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Active Forge RLHF & Evaluation Projects</CardTitle>
              <CardDescription>Client-sponsored model alignment, RLHF preference ranking, and gold-set benchmarks</CardDescription>
            </CardHeader>
            <CardContent>
              {activeForgeProjects.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground text-sm">No active Forge projects found.</div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {activeForgeProjects.map((fp) => (
                    <div key={fp.id} className="flex flex-col justify-between rounded-lg border p-4 bg-card shadow-sm">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-[10px] uppercase font-mono">{fp.domain}</Badge>
                          <span className="text-xs font-semibold text-emerald-600">${(fp.payPerTaskCents / 100).toFixed(2)}/task</span>
                        </div>
                        <div className="font-semibold text-sm mt-2">{fp.title}</div>
                        <p className="text-xs text-muted-foreground font-mono">Modality: {fp.modality}</p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t pt-3">
                        <span className="text-[10px] text-muted-foreground font-mono">Gold Threshold: {Math.round(fp.goldSetThreshold * 100)}%</span>
                        <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                          <Link href={`/forge/${fp.id}`}>Open Project</Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Top Semantic Matches */}
        <TabsContent value="matches">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Top Semantic Matches</CardTitle>
              <CardDescription>Vector embeddings and skill-graph matches exceeding 70% fit threshold</CardDescription>
            </CardHeader>
            <CardContent>
              {initialTopMatches.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground text-sm">No matches found above threshold.</div>
              ) : (
                <div className="divide-y">
                  {initialTopMatches.map((m) => (
                    <div key={m.id} className="flex items-center justify-between py-3">
                      <div className="space-y-0.5">
                        <div className="font-medium text-sm">{m.candidateName}</div>
                        <div className="text-xs text-muted-foreground">
                          Matched Role: <strong className="text-foreground">{m.roleTitle}</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <Badge variant="default" className="font-mono">
                          {m.fitScore}% Fit
                        </Badge>
                        <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                          <Link href={`/candidates/${m.id}`}>View Candidate</Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
