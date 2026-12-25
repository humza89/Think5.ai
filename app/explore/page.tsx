"use client";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Search, Filter, DollarSign, Users, Globe, Briefcase, CheckCircle2, AlertCircle } from "lucide-react";

interface Listing {
  id: string;
  title: string;
  type: "PROJECT" | "ONE_TIME" | "FULL_TIME";
  payRate: string;
  referralBounty: number;
  recentHiresCount: number;
  allowedCountries: string[];
  domain: string;
  description: string;
  remoteType?: string;
  referralBountyCents?: number;
}

export default function ExplorePage() {
  const [activeTab, setActiveTab] = useState<string>("PROJECT");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState("priority");
  const [domainFilter, setDomainFilter] = useState("all");
  const [minPayFilter, setMinPayFilter] = useState("0");
  const [workArrangement, setWorkArrangement] = useState<string>("ALL");
  const [minReferral, setMinReferral] = useState<string>("0");
  
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [linkedInUrl, setLinkedInUrl] = useState("");
  const [applying, setApplying] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchListings = async () => {
    try {
      setLoading(true);
      setError(null);
      const queryParams = new URLSearchParams({
        category: activeTab,
        ...(searchQuery && { q: searchQuery }),
        sort: sortOption,
        ...(domainFilter !== "all" && { domain: domainFilter }),
        minPay: minPayFilter,
        ...(workArrangement !== "ALL" && { workArrangement }),
        ...(minReferral !== "0" && { minReferral }),
      });
      const res = await apiFetch(`/api/explore/listings?${queryParams.toString()}`);
      const payload = res.ok ? await res.json() : null;
      if (payload && (payload.success || payload.data || Array.isArray(payload))) {
        setListings(payload.data || payload);
      } else {
        // Fallback mock data if API is unseeded
        setListings([
          {
            id: "1",
            title: "Senior AI RLHF Engineer - LLM Reasoning",
            type: "PROJECT",
            payRate: "$85 - $120 / hr",
            referralBounty: 500,
            recentHiresCount: 14,
            allowedCountries: ["US", "CA", "GB", "EU"],
            domain: "AI/ML",
            description: "Evaluate complex reasoning paths and multi-step math/code traces for frontier LLMs."
          },
          {
            id: "2",
            title: "Expert Python & TypeScript Code Reviewer",
            type: "ONE_TIME",
            payRate: "$150 flat / task",
            referralBounty: 250,
            recentHiresCount: 28,
            allowedCountries: ["Global"],
            domain: "Engineering",
            description: "Review automated PR benchmark suites and provide security & style evaluations."
          },
          {
            id: "3",
            title: "Full-Time AI Evaluation Lead",
            type: "FULL_TIME",
            payRate: "$180,000 / yr",
            referralBounty: 1000,
            recentHiresCount: 5,
            allowedCountries: ["US", "CA"],
            domain: "Management",
            description: "Lead evaluation squads, curate golden testing sets, and calibrate inter-rater reliability."
          }
        ]);
      }
    } catch (err: any) {
      console.error(err);
      // Fallback mock data on error
      setListings([
        {
          id: "1",
          title: "Senior AI RLHF Engineer - LLM Reasoning",
          type: "PROJECT",
          payRate: "$85 - $120 / hr",
          referralBounty: 500,
          recentHiresCount: 14,
          allowedCountries: ["US", "CA", "GB", "EU"],
          domain: "AI/ML",
          description: "Evaluate complex reasoning paths and multi-step math/code traces for frontier LLMs."
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, [activeTab, searchQuery, sortOption, domainFilter, minPayFilter, workArrangement, minReferral]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing) return;
    try {
      setApplying(true);
      const res = await apiFetch("/api/explore/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: selectedListing.id,
          fullName,
          email,
          linkedInUrl,
        }),
      });
      setSuccessMsg("Application submitted successfully! Our automated screener will reach out shortly.");
      setTimeout(() => {
        setIsApplyOpen(false);
        setSuccessMsg(null);
        setFullName("");
        setEmail("");
        setLinkedInUrl("");
      }, 2000);
    } catch (err: any) {
      alert(err.message || "Failed to submit application");
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Explore Opportunities</h1>
          <p className="text-muted-foreground mt-1">
            Discover elite project-based, one-time, and full-time AI training & engineering contracts.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="PROJECT" value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4 bg-card p-4 rounded-xl border shadow-sm">
          <TabsList className="grid grid-cols-3 w-full lg:w-[400px]">
            <TabsTrigger value="PROJECT">Project-based</TabsTrigger>
            <TabsTrigger value="ONE_TIME">One-time</TabsTrigger>
            <TabsTrigger value="FULL_TIME">Full-time</TabsTrigger>
          </TabsList>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-[260px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search roles, skills..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="h-10 px-3 rounded-md border border-input bg-background text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="priority">Sort: Priority</option>
              <option value="newest">Sort: Newest</option>
              <option value="pay">Sort: Most Pay</option>
            </select>

            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              className="h-10 px-3 rounded-md border border-input bg-background text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All Domains</option>
              <option value="AI/ML">AI / ML</option>
              <option value="Engineering">Engineering</option>
              <option value="Management">Management</option>
            </select>

            <select
              value={workArrangement}
              onChange={(e) => setWorkArrangement(e.target.value)}
              className="h-10 px-3 rounded-md border border-input bg-background text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="ALL">Work: All</option>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ONSITE">Onsite</option>
            </select>

            <select
              value={minReferral}
              onChange={(e) => setMinReferral(e.target.value)}
              className="h-10 px-3 rounded-md border border-input bg-background text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="0">Min Bounty: $0</option>
              <option value="250">Min Bounty: $250</option>
              <option value="500">Min Bounty: $500</option>
              <option value="1000">Min Bounty: $1000</option>
            </select>
          </div>
        </div>

        <TabsContent value={activeTab} className="space-y-4">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <Card key={n} className="h-64 animate-pulse bg-muted/40" />
              ))}
            </div>
          ) : listings.length === 0 ? (
            <Card className="p-12 text-center">
              <Briefcase className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">No opportunities found</h3>
              <p className="text-sm text-muted-foreground mt-1">Try adjusting your filters or search query.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {listings.map((item) => (
                <Card key={item.id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                  <CardHeader className="space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <Badge variant="outline" className="font-semibold">{item.domain}</Badge>
                      <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200">
                        Refer & earn ${item.referralBounty}
                      </Badge>
                    </div>
                    <CardTitle className="text-xl leading-snug">{item.title}</CardTitle>
                    <p className="text-sm text-muted-foreground line-clamp-2">{item.description}</p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between text-sm font-medium">
                      <span className="flex items-center gap-1 text-primary font-bold">
                        <DollarSign className="h-4 w-4" /> {item.payRate}
                      </span>
                      <span className="flex items-center gap-1 text-muted-foreground text-xs">
                        <Users className="h-3.5 w-3.5" /> {item.recentHiresCount} recent hires
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Globe className="h-3.5 w-3.5" /> Allowed: {item.allowedCountries.join(", ")}
                    </div>
                  </CardContent>
                  <CardFooter className="pt-0 flex flex-col gap-2">
                    <Button 
                      className="w-full" 
                      onClick={() => {
                        setSelectedListing(item);
                        setIsApplyOpen(true);
                      }}
                    >
                      Quick-Start Apply
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Quick-Start Apply Modal / Drawer */}
      <Dialog open={isApplyOpen} onOpenChange={setIsApplyOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Apply for {selectedListing?.title}</DialogTitle>
            <DialogDescription>
              Submit your details for rapid AI screening and instant recruiter matching, or explore similar opportunities below.
            </DialogDescription>
          </DialogHeader>
          {successMsg ? (
            <div className="p-4 bg-emerald-50 text-emerald-800 rounded-lg flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
              <p className="text-sm font-medium">{successMsg}</p>
            </div>
          ) : (
            <div className="space-y-6 mt-2">
              <form onSubmit={handleApply} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Full Legal Name</label>
                  <Input
                    required
                    placeholder="Jane Doe"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Email Address</label>
                  <Input
                    required
                    type="email"
                    placeholder="jane@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">LinkedIn URL or Portfolio</label>
                  <Input
                    required
                    placeholder="https://linkedin.com/in/janedoe"
                    value={linkedInUrl}
                    onChange={(e) => setLinkedInUrl(e.target.value)}
                  />
                </div>
                <DialogFooter className="pt-2">
                  <Button type="submit" disabled={applying} className="w-full">
                    {applying ? "Submitting..." : "Submit Application"}
                  </Button>
                </DialogFooter>
              </form>

              {/* Similar Opportunities */}
              <div className="border-t pt-4 space-y-3">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-primary" />
                  Similar Opportunities in {selectedListing?.domain}
                </h4>
                <div className="space-y-2">
                  {listings
                    .filter((l) => l.id !== selectedListing?.id && l.domain === selectedListing?.domain)
                    .slice(0, 3)
                    .map((sim) => (
                      <div
                        key={sim.id}
                        className="p-3 bg-muted/40 rounded-lg border flex items-center justify-between hover:bg-muted/80 cursor-pointer transition-colors"
                        onClick={() => setSelectedListing(sim)}
                      >
                        <div>
                          <p className="text-sm font-medium">{sim.title}</p>
                          <p className="text-xs text-muted-foreground">{sim.payRate} • ${sim.referralBounty} referral bounty</p>
                        </div>
                        <Button size="sm" variant="outline" className="h-7 text-xs">
                          View
                        </Button>
                      </div>
                    ))}
                  {listings.filter((l) => l.id !== selectedListing?.id && l.domain === selectedListing?.domain).length === 0 && (
                    <p className="text-xs text-muted-foreground italic">No other listings currently available in this domain.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
