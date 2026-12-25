"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Clock,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Plus,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface TimeEntry {
  id: string;
  contractId: string;
  startedAt: string;
  endedAt: string;
  activeMinutes: number;
  source: string;
  externalEventId?: string;
  activityScore?: number;
  vpnBlocked: boolean;
  status: string;
  notes?: string;
}

interface Deliverable {
  id: string;
  contractId: string;
  title: string;
  artifactUrl?: string;
  amountCents: number;
  status: string;
  createdAt: string;
}

interface Contract {
  id: string;
  title: string;
  status: string;
  weeklyHourCap?: number;
  hourlyRateCents?: number;
  currency: string;
  timeEntries?: TimeEntry[];
  deliverables?: Deliverable[];
  job?: { id: string; title: string };
}

export default function CandidateTimeTrackingPage() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingTime, setSubmittingTime] = useState(false);
  const [submittingDeliverable, setSubmittingDeliverable] = useState(false);

  // Time logging form state
  const [selectedContractId, setSelectedContractId] = useState("");
  const [activeMinutes, setActiveMinutes] = useState("60");
  const [startedAt, setStartedAt] = useState("");
  const [endedAt, setEndedAt] = useState("");
  const [timeNotes, setTimeNotes] = useState("");

  // Deliverable submission form state
  const [deliverableContractId, setDeliverableContractId] = useState("");
  const [deliverableTitle, setDeliverableTitle] = useState("");
  const [artifactUrl, setArtifactUrl] = useState("");
  const [amountCents, setAmountCents] = useState("10000");

  const fetchContracts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/contracts");
      if (!res.ok) throw new Error(`Failed to load contracts (${res.status})`);
      const data = await res.json();
      const list = data.contracts || [];
      setContracts(list);
      if (list.length > 0 && !selectedContractId) {
        setSelectedContractId(list[0].id);
        setDeliverableContractId(list[0].id);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to fetch contracts");
    } finally {
      setLoading(false);
    }
  }, [selectedContractId]);

  useEffect(() => {
    fetchContracts();
    // Default startedAt / endedAt to today
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    setStartedAt(oneHourAgo.toISOString().slice(0, 16));
    setEndedAt(now.toISOString().slice(0, 16));
  }, [fetchContracts]);

  const handleLogTime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContractId) {
      toast.error("Please select a contract");
      return;
    }
    const mins = parseInt(activeMinutes, 10);
    if (isNaN(mins) || mins <= 0) {
      toast.error("Valid active minutes required");
      return;
    }

    setSubmittingTime(true);
    try {
      const payload = {
        activeMinutes: mins,
        startedAt: startedAt ? new Date(startedAt).toISOString() : new Date().toISOString(),
        endedAt: endedAt ? new Date(endedAt).toISOString() : new Date().toISOString(),
        notes: timeNotes.trim() || undefined,
      };

      const res = await apiFetch(`/api/contracts/${selectedContractId}/time-entries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || `Failed to log time (${res.status})`);
      }

      toast.success("Time entry logged successfully!");
      setTimeNotes("");
      fetchContracts();
    } catch (err: any) {
      toast.error(err.message || "Failed to log time entry");
    } finally {
      setSubmittingTime(false);
    }
  };

  const handleSubmitDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverableContractId) {
      toast.error("Please select a contract");
      return;
    }
    if (!deliverableTitle.trim()) {
      toast.error("Deliverable title required");
      return;
    }
    const cents = parseInt(amountCents, 10);
    if (isNaN(cents) || cents <= 0) {
      toast.error("Valid amount in cents required");
      return;
    }

    setSubmittingDeliverable(true);
    try {
      const payload = {
        title: deliverableTitle.trim(),
        artifactUrl: artifactUrl.trim() || undefined,
        amountCents: cents,
      };

      const res = await apiFetch(`/api/contracts/${deliverableContractId}/deliverables`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || `Failed to submit deliverable (${res.status})`);
      }

      toast.success("Deliverable submitted successfully!");
      setDeliverableTitle("");
      setArtifactUrl("");
      fetchContracts();
    } catch (err: any) {
      toast.error(err.message || "Failed to submit deliverable");
    } finally {
      setSubmittingDeliverable(false);
    }
  };

  const activeContracts = contracts.filter((c) => c.status === "ACTIVE");

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Clock className="h-8 w-8 text-primary" />
          Time Tracking & Deliverable Submission
        </h1>
        <p className="text-muted-foreground mt-1">
          Log active work hours, view weekly hour caps, and submit deliverables for verification.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          {/* Active Contracts & Weekly Hour Cap Progress */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {contracts.length === 0 ? (
              <Card className="col-span-full">
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Briefcase className="h-10 w-10 text-muted-foreground mb-3" />
                  <h3 className="text-lg font-semibold">No contracts found</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    You do not have any active or past contracts assigned yet.
                  </p>
                </CardContent>
              </Card>
            ) : (
              contracts.map((contract) => {
                const totalMinutes = (contract.timeEntries || []).reduce(
                  (acc, entry) => acc + (entry.activeMinutes || 0),
                  0
                );
                const totalHours = (totalMinutes / 60).toFixed(1);
                const cap = contract.weeklyHourCap || 40;
                const progressPct = Math.min(100, Math.round((parseFloat(totalHours) / cap) * 100));

                return (
                  <Card key={contract.id} className="flex flex-col justify-between">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-base font-semibold truncate">
                          {contract.title}
                        </CardTitle>
                        <Badge
                          variant={contract.status === "ACTIVE" ? "default" : "secondary"}
                        >
                          {contract.status}
                        </Badge>
                      </div>
                      <CardDescription className="text-xs">
                        {contract.job?.title || "Contract Agreement"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                          <span>Weekly Hours: {totalHours}h / {cap}h cap</span>
                          <span>{progressPct}%</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-primary h-full transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="text-xs text-muted-foreground flex justify-between pt-2 border-t">
                        <span>Rate: ${((contract.hourlyRateCents || 0) / 100).toFixed(2)}/hr</span>
                        <span>{contract.timeEntries?.length || 0} time entries</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          {/* Forms Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Log Time Form */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Clock className="h-5 w-5 text-primary" />
                  Log Time Entry
                </CardTitle>
                <CardDescription>
                  Record active minutes worked on an active contract.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleLogTime} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Select Contract</label>
                    <Select
                      value={selectedContractId}
                      onValueChange={setSelectedContractId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select contract" />
                      </SelectTrigger>
                      <SelectContent>
                        {activeContracts.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Active Minutes</label>
                      <Input
                        type="number"
                        min="1"
                        value={activeMinutes}
                        onChange={(e) => setActiveMinutes(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Started At</label>
                      <Input
                        type="datetime-local"
                        value={startedAt}
                        onChange={(e) => setStartedAt(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Ended At</label>
                    <Input
                      type="datetime-local"
                      value={endedAt}
                      onChange={(e) => setEndedAt(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Notes / Work Summary</label>
                    <Textarea
                      placeholder="Summarize tasks completed during this block..."
                      value={timeNotes}
                      onChange={(e) => setTimeNotes(e.target.value)}
                    />
                  </div>

                  <Button type="submit" className="w-full" disabled={submittingTime}>
                    {submittingTime && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    <Plus className="h-4 w-4 mr-2" />
                    Log Time Entry
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Submit Deliverable Form */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <Upload className="h-5 w-5 text-primary" />
                  Submit Deliverable
                </CardTitle>
                <CardDescription>
                  Submit milestone artifacts or deliverables for review and payout.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmitDeliverable} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Select Contract</label>
                    <Select
                      value={deliverableContractId}
                      onValueChange={setDeliverableContractId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select contract" />
                      </SelectTrigger>
                      <SelectContent>
                        {activeContracts.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Deliverable Title</label>
                    <Input
                      placeholder="e.g. Phase 1 Architecture Spec & PR"
                      value={deliverableTitle}
                      onChange={(e) => setDeliverableTitle(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Artifact URL</label>
                    <Input
                      type="url"
                      placeholder="https://github.com/... or https://figma.com/..."
                      value={artifactUrl}
                      onChange={(e) => setArtifactUrl(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Amount (Cents)</label>
                    <Input
                      type="number"
                      min="100"
                      value={amountCents}
                      onChange={(e) => setAmountCents(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Equivalent to ${(parseInt(amountCents || "0", 10) / 100).toFixed(2)} USD
                    </p>
                  </div>

                  <Button type="submit" className="w-full" disabled={submittingDeliverable}>
                    {submittingDeliverable && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    <Upload className="h-4 w-4 mr-2" />
                    Submit Deliverable
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Recent Time Entries & Deliverables */}
          <div className="space-y-6">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Recent Time Entries & Deliverables
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Time Entries List */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Logged Time Entries</CardTitle>
                  <CardDescription>Recent time blocks logged across all contracts</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {contracts.flatMap((c) => (c.timeEntries || []).map((e) => ({ ...e, contractTitle: c.title }))).length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-6">No time entries recorded yet.</p>
                    ) : (
                      contracts
                        .flatMap((c) => (c.timeEntries || []).map((e) => ({ ...e, contractTitle: c.title })))
                        .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
                        .slice(0, 10)
                        .map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between p-3 rounded-lg border bg-background text-sm"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold">{entry.contractTitle}</span>
                                {entry.vpnBlocked && (
                                  <Badge variant="destructive" className="text-[10px] flex items-center gap-1">
                                    <ShieldAlert className="h-3 w-3" /> VPN Blocked
                                  </Badge>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {Math.round(entry.activeMinutes / 60 * 10) / 10} hours • Source: {entry.source}
                                {entry.notes && ` • "${entry.notes}"`}
                              </p>
                            </div>
                            <Badge variant={entry.status === "APPROVED" ? "default" : "secondary"}>
                              {entry.status}
                            </Badge>
                          </div>
                        ))
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Deliverables List */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Deliverable Submissions</CardTitle>
                  <CardDescription>Milestone deliverables submitted for review</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {contracts.flatMap((c) => (c.deliverables || []).map((d) => ({ ...d, contractTitle: c.title }))).length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-6">No deliverables submitted yet.</p>
                    ) : (
                      contracts
                        .flatMap((c) => (c.deliverables || []).map((d) => ({ ...d, contractTitle: c.title })))
                        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                        .slice(0, 10)
                        .map((del) => (
                          <div
                            key={del.id}
                            className="flex items-center justify-between p-3 rounded-lg border bg-background text-sm"
                          >
                            <div className="space-y-1">
                              <span className="font-semibold">{del.title}</span>
                              <p className="text-xs text-muted-foreground">
                                {del.contractTitle} • ${(del.amountCents / 100).toFixed(2)}
                              </p>
                            </div>
                            <Badge variant={del.status === "APPROVED" ? "default" : "secondary"}>
                              {del.status}
                            </Badge>
                          </div>
                        ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}