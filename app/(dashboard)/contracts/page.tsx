"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CheckCircle2, XCircle, AlertTriangle, Clock, ShieldCheck, FileCheck, Users, DollarSign } from "lucide-react";

interface ContractItem {
  id: string;
  candidateName: string;
  contractTitle: string;
  type: "HOURLY" | "DELIVERABLE";
  rate: string;
  weeklyHourCap?: number;
  hoursLogged?: number;
  status: "ACTIVE" | "PENDING_APPROVAL" | "COMPLETED";
}

interface TimeEntry {
  id: string;
  candidateName: string;
  contractTitle: string;
  hours: number;
  vpnBlocked: boolean;
  date: string;
  status: "PENDING" | "APPROVED" | "DISPUTED";
}

interface DeliverableSubmission {
  id: string;
  candidateName: string;
  deliverableTitle: string;
  summary: string;
  status: "PENDING" | "APPROVED" | "DISPUTED";
  submittedAt: string;
}

export default function ContractsDashboardPage() {
  const [activeTab, setActiveTab] = useState("contracts");
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableSubmission[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/contracts");
      const payload = res.ok ? await res.json() : null;
      const data = payload?.data || payload;
      if (res.ok && data) {
        setContracts(data.contracts || []);
        setTimeEntries(data.timeEntries || []);
        setDeliverables(data.deliverables || []);
      } else {
        // Fallback mock
        setContracts([
          {
            id: "con-1",
            candidateName: "Jane Doe",
            contractTitle: "Senior AI RLHF Engineer",
            type: "HOURLY",
            rate: "$110 / hr",
            weeklyHourCap: 40,
            hoursLogged: 36.5,
            status: "ACTIVE"
          },
          {
            id: "con-2",
            candidateName: "Alex Vance",
            contractTitle: "Math Benchmark Curation",
            type: "DELIVERABLE",
            rate: "$450 / milestone",
            status: "ACTIVE"
          }
        ]);
        setTimeEntries([
          {
            id: "te-1",
            candidateName: "Jane Doe",
            contractTitle: "Senior AI RLHF Engineer",
            hours: 8.5,
            vpnBlocked: false,
            date: "2026-12-24",
            status: "PENDING"
          },
          {
            id: "te-2",
            candidateName: "Bob Smith",
            contractTitle: "Code Reviewer",
            hours: 6.0,
            vpnBlocked: true, // Flagged!
            date: "2026-12-24",
            status: "PENDING"
          }
        ]);
        setDeliverables([
          {
            id: "del-1",
            candidateName: "Alex Vance",
            deliverableTitle: "Milestone 2: 500 Complex Proofs",
            summary: "Completed verification and LaTeX formatting for 500 algebraic reasoning traces.",
            status: "PENDING",
            submittedAt: "2026-12-24"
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
    fetchData();
  }, []);

  const handleAction = async (type: string, id: string, action: "APPROVE" | "DISPUTE") => {
    try {
      const res = await apiFetch("/api/contracts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, id, action }),
      });
      alert(`Successfully ${action.toLowerCase()}d item #${id}`);
      fetchData();
    } catch (err: any) {
      alert(err.message || "Failed to update item");
    }
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Contracts & Deliverables Approval</h1>
        <p className="text-muted-foreground mt-1">
          Review active hourly & deliverable contracts, inspect flagged time entries, and approve milestones.
        </p>
      </div>

      <Tabs defaultValue="contracts" value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-3 w-full lg:w-[450px]">
          <TabsTrigger value="contracts">Active Contracts</TabsTrigger>
          <TabsTrigger value="time">Time Entries ({timeEntries.filter(t => t.status === "PENDING").length})</TabsTrigger>
          <TabsTrigger value="deliverables">Deliverables ({deliverables.filter(d => d.status === "PENDING").length})</TabsTrigger>
        </TabsList>

        {/* Active Contracts Tab */}
        <TabsContent value="contracts" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {contracts.map((con) => (
              <Card key={con.id} className="flex flex-col justify-between">
                <CardHeader className="space-y-2">
                  <div className="flex justify-between items-center">
                    <Badge variant="outline">{con.type}</Badge>
                    <span className="font-bold text-primary">{con.rate}</span>
                  </div>
                  <CardTitle className="text-xl">{con.contractTitle}</CardTitle>
                  <p className="text-sm font-medium text-muted-foreground">Candidate: {con.candidateName}</p>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {con.type === "HOURLY" && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Weekly Hour Cap:</span>
                        <span className="font-semibold">{con.weeklyHourCap} hrs / wk</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Hours Logged:</span>
                        <span className="font-semibold text-emerald-600">{con.hoursLogged} hrs</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Time Entries Tab */}
        <TabsContent value="time" className="space-y-4">
          <div className="border rounded-xl bg-card overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                  <th className="p-4">Candidate</th>
                  <th className="p-4">Contract</th>
                  <th className="p-4">Hours</th>
                  <th className="p-4">Security / VPN Flag</th>
                  <th className="p-4">Date</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y text-sm">
                {timeEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-muted/30">
                    <td className="p-4 font-medium">{entry.candidateName}</td>
                    <td className="p-4 text-muted-foreground">{entry.contractTitle}</td>
                    <td className="p-4 font-bold">{entry.hours} hrs</td>
                    <td className="p-4">
                      {entry.vpnBlocked ? (
                        <Badge variant="destructive" className="flex items-center gap-1 w-max">
                          <AlertTriangle className="h-3.5 w-3.5" /> VPN / Proxy Flagged
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-emerald-600 border-emerald-200">Clean</Badge>
                      )}
                    </td>
                    <td className="p-4 text-muted-foreground">{entry.date}</td>
                    <td className="p-4 text-right space-x-2">
                      <Button size="sm" variant="default" onClick={() => handleAction("time", entry.id, "APPROVE")}>
                        Approve
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleAction("time", entry.id, "DISPUTE")}>
                        Dispute
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Deliverables Tab */}
        <TabsContent value="deliverables" className="space-y-4">
          <div className="space-y-4">
            {deliverables.map((del) => (
              <Card key={del.id} className="p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{del.candidateName}</Badge>
                    <span className="text-xs text-muted-foreground">{del.submittedAt}</span>
                  </div>
                  <h3 className="text-lg font-bold">{del.deliverableTitle}</h3>
                  <p className="text-sm text-muted-foreground max-w-2xl">{del.summary}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleAction("deliverable", del.id, "APPROVE")}>
                    Approve Milestone
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => handleAction("deliverable", del.id, "DISPUTE")}>
                    Dispute
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
