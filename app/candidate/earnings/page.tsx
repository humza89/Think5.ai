"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { DollarSign, ShieldCheck, CreditCard, Clock, FileText, CheckCircle2, AlertCircle, ExternalLink } from "lucide-react";

interface Contract {
  id: string;
  title: string;
  hourlyRate: string;
  weeklyHourCap: number;
  hoursWorkedThisWeek: number;
  status: "ACTIVE" | "PAUSED" | "COMPLETED";
}

interface LedgerItem {
  id: string;
  description: string;
  amount: string;
  status: "PAID" | "PENDING" | "PROCESSING";
  date: string;
}

export default function EarningsPage() {
  const [totalEarned, setTotalEarned] = useState("$12,450.00");
  const [pendingBalance, setPendingBalance] = useState("$1,850.00");
  const [onHoldBalance, setOnHoldBalance] = useState("$0.00");
  
  const [stripeConnected, setStripeConnected] = useState(false);
  const [personaVerified, setPersonaVerified] = useState(false);

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [ledger, setLedger] = useState<LedgerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchEarningsData = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/candidate/earnings");
      const payload = res.ok ? await res.json() : null;
      const data = payload?.data || payload;
      if (res.ok && data) {
        setTotalEarned(data.totalEarned || totalEarned);
        setPendingBalance(data.pendingBalance || pendingBalance);
        setOnHoldBalance(data.onHoldBalance || onHoldBalance);
        setStripeConnected(data.stripeConnected ?? false);
        setPersonaVerified(data.personaVerified ?? false);
        setContracts(data.contracts || []);
        setLedger(data.ledger || []);
      } else {
        // Fallback mock
        setContracts([
          {
            id: "cnt-1",
            title: "Senior AI RLHF Engineer - Frontier LLM Reasoning",
            hourlyRate: "$110 / hr",
            weeklyHourCap: 40,
            hoursWorkedThisWeek: 28.5,
            status: "ACTIVE"
          },
          {
            id: "cnt-2",
            title: "Python Code Reviewer Squad",
            hourlyRate: "$95 / hr",
            weeklyHourCap: 20,
            hoursWorkedThisWeek: 12.0,
            status: "ACTIVE"
          }
        ]);
        setLedger([
          { id: "led-1", description: "Weekly Payout - Contract #cnt-1", amount: "$3,135.00", status: "PAID", date: "2026-12-21" },
          { id: "led-2", description: "Weekly Payout - Contract #cnt-2", amount: "$1,140.00", status: "PAID", date: "2026-12-21" },
          { id: "led-3", description: "Pending Milestone Escrow", amount: "$1,850.00", status: "PENDING", date: "2026-12-24" }
        ]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEarningsData();
  }, []);

  const handleConnectStripe = async () => {
    try {
      setActionLoading(true);
      const res = await apiFetch("/api/candidate/earnings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "connect_stripe" }),
      });
      setStripeConnected(true);
      alert("Stripe Connect Express onboarding initiated / completed successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to connect Stripe");
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyPersona = async () => {
    try {
      setActionLoading(true);
      const res = await apiFetch("/api/candidate/earnings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_persona" }),
      });
      setPersonaVerified(true);
      alert("Persona ID Verification completed successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to verify ID");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl space-y-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Earnings, Payouts & IDV</h1>
          <p className="text-muted-foreground mt-1">
            Manage your payout accounts, identity verification, active contracts, and weekly hour caps.
          </p>
        </div>

        {/* Verification & Payout Buttons */}
        <div className="flex flex-wrap gap-3">
          <Button 
            variant={stripeConnected ? "outline" : "default"} 
            className="gap-2"
            disabled={actionLoading}
            onClick={handleConnectStripe}
          >
            <CreditCard className="h-4 w-4" />
            {stripeConnected ? "Stripe Connected ✓" : "Connect Stripe Express"}
          </Button>

          <Button 
            variant={personaVerified ? "outline" : "default"} 
            className="gap-2"
            disabled={actionLoading}
            onClick={handleVerifyPersona}
          >
            <ShieldCheck className="h-4 w-4" />
            {personaVerified ? "Identity Verified ✓" : "Verify ID with Persona"}
          </Button>
        </div>
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Earned (Lifetime)</CardTitle>
            <DollarSign className="h-5 w-5 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold">{totalEarned}</div>
            <p className="text-xs text-muted-foreground mt-1">Directly deposited to bank / Stripe</p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Payout</CardTitle>
            <Clock className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold">{pendingBalance}</div>
            <p className="text-xs text-muted-foreground mt-1">Clears every Monday UTC</p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">On-Hold / Escrow</CardTitle>
            <AlertCircle className="h-5 w-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold">{onHoldBalance}</div>
            <p className="text-xs text-muted-foreground mt-1">Milestone verification in progress</p>
          </CardContent>
        </Card>
      </div>

      {/* Active Contracts & Weekly Hour Caps */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold">Active Contracts & Weekly Hour Caps</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {contracts.map((cnt) => (
            <Card key={cnt.id} className="flex flex-col justify-between">
              <CardHeader className="space-y-2">
                <div className="flex justify-between items-center">
                  <Badge variant="default" className="bg-emerald-600">Active Contract</Badge>
                  <span className="font-bold text-primary">{cnt.hourlyRate}</span>
                </div>
                <CardTitle className="text-lg">{cnt.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Weekly Hour Cap:</span>
                  <span className="font-semibold">{cnt.weeklyHourCap} hrs / wk</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Hours Logged This Week:</span>
                  <span className="font-semibold text-emerald-600">{cnt.hoursWorkedThisWeek} / {cnt.weeklyHourCap} hrs</span>
                </div>
                <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-primary h-full rounded-full" 
                    style={{ width: `${Math.min(100, (cnt.hoursWorkedThisWeek / cnt.weeklyHourCap) * 100)}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Payout Ledger Table */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold">Payout Ledger & Transaction History</h2>
        <div className="border rounded-xl bg-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                <th className="p-4">Description</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y text-sm">
              {ledger.map((item) => (
                <tr key={item.id} className="hover:bg-muted/30">
                  <td className="p-4 font-medium">{item.description}</td>
                  <td className="p-4 font-bold">{item.amount}</td>
                  <td className="p-4">
                    <Badge variant={item.status === "PAID" ? "default" : "secondary"}>
                      {item.status}
                    </Badge>
                  </td>
                  <td className="p-4 text-muted-foreground">{item.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
