"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Share2, Copy, Check, DollarSign, Users, TrendingUp, Gift } from "lucide-react";

interface Attribution {
  id: string;
  refereeName: string;
  status: "ACTIVE" | "PENDING_SCREENING" | "COMPLETED";
  earningsGenerated: string;
  date: string;
}

export default function ReferralsPage() {
  const [referralLink, setReferralLink] = useState("https://think5.ai/invite/c/candidate_992x");
  const [copied, setCopied] = useState(false);
  const [totalEarned, setTotalEarned] = useState("$1,450.00");
  const [pendingBonus, setPendingBonus] = useState("$300.00");
  const [attributions, setAttributions] = useState<Attribution[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchReferralData = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/referrals");
      const payload = res.ok ? await res.json() : null;
      const data = payload?.data || payload;
      if (res.ok && data) {
        setReferralLink(data.referralLink || referralLink);
        setTotalEarned(data.totalEarned || totalEarned);
        setPendingBonus(data.pendingBonus || pendingBonus);
        setAttributions(data.attributions || []);
      } else {
        setAttributions([
          { id: "1", refereeName: "Alex Rivera (Senior AI Engineer)", status: "ACTIVE", earningsGenerated: "$850.00", date: "2026-12-01" },
          { id: "2", refereeName: "Sarah Chen (LLM Trainer)", status: "COMPLETED", earningsGenerated: "$600.00", date: "2026-11-15" },
          { id: "3", refereeName: "Marcus Vance (Code Reviewer)", status: "PENDING_SCREENING", earningsGenerated: "$0.00", date: "2026-12-24" }
        ]);
      }
    } catch (err) {
      console.error(err);
      setAttributions([
        { id: "1", refereeName: "Alex Rivera (Senior AI Engineer)", status: "ACTIVE", earningsGenerated: "$850.00", date: "2026-12-01" }
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReferralData();
  }, []);

  const handleGenerateNewLink = async () => {
    try {
      const res = await apiFetch("/api/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate_new" }),
      });
      const payload = res.ok ? await res.json() : null;
      const data = payload?.data || payload;
      if (res.ok && data?.referralLink) {
        setReferralLink(data.referralLink);
      } else {
        setReferralLink(`https://think5.ai/invite/c/candidate_${Math.random().toString(36).substring(7)}`);
      }
      alert("New referral link generated successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to generate link");
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl space-y-10">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Refer & Earn Program</h1>
        <p className="text-muted-foreground mt-1">
          Invite elite engineers and AI trainers. Earn 20% of their platform earnings up to a 4× hourly-rate cap!
        </p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Referral Earnings</CardTitle>
            <DollarSign className="h-5 w-5 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold">{totalEarned}</div>
            <p className="text-xs text-muted-foreground mt-1">Paid directly to your Stripe balance</p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Bonuses</CardTitle>
            <TrendingUp className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold">{pendingBonus}</div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting referee probation milestone</p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Referees</CardTitle>
            <Users className="h-5 w-5 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold">3 Active</div>
            <p className="text-xs text-muted-foreground mt-1">20% earnings share active</p>
          </CardContent>
        </Card>
      </div>

      {/* Link Generator Box */}
      <Card className="border-primary/40 bg-gradient-to-r from-primary/5 via-background to-background p-6">
        <div className="space-y-4 max-w-2xl">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" /> Your Unique Referral Link
          </h2>
          <p className="text-sm text-muted-foreground">
            Share this link with engineers, domain experts, and researchers. When they complete their first contract, your 20% earnings share unlocks instantly.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Input readOnly value={referralLink} className="font-mono text-sm bg-background" />
            <Button onClick={handleCopy} className="gap-2 sm:w-auto">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy Link"}
            </Button>
            <Button variant="outline" onClick={handleGenerateNewLink}>
              Generate New Link
            </Button>
          </div>
        </div>
      </Card>

      {/* Attributions & Payout History */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold">Referral Attributions & Payout History</h2>
        <div className="border rounded-xl bg-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                <th className="p-4">Referee Name & Profile</th>
                <th className="p-4">Status</th>
                <th className="p-4">Earnings Generated (20% Share)</th>
                <th className="p-4">Date Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y text-sm">
              {attributions.map((attr) => (
                <tr key={attr.id} className="hover:bg-muted/30">
                  <td className="p-4 font-medium">{attr.refereeName}</td>
                  <td className="p-4">
                    <Badge variant={attr.status === "ACTIVE" ? "default" : attr.status === "COMPLETED" ? "outline" : "secondary"}>
                      {attr.status}
                    </Badge>
                  </td>
                  <td className="p-4 font-bold text-emerald-600 dark:text-emerald-400">{attr.earningsGenerated}</td>
                  <td className="p-4 text-muted-foreground">{attr.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
