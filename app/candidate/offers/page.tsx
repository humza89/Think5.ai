"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, ArrowRight, DollarSign, Clock, Zap } from "lucide-react";

interface Offer {
  id: string;
  title?: string;
  roleTitle?: string;
  rateType?: "HOURLY" | "DELIVERABLE";
  rateAmount?: number;
  weeklyHourCap?: number;
  isInstantOffer?: boolean;
  status: string;
  createdAt: string;
}

export default function CandidateOffersPage() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchOffers() {
      try {
        const res = await apiFetch("/api/offers");
        const data = res.ok ? await res.json() : null;
        if (data) {
          const list = Array.isArray(data) ? data : data.offers || [];
          setOffers(list);
        } else {
          // fallback mock data
          setOffers([
            {
              id: "off-101",
              roleTitle: "Senior AI Training Specialist",
              rateType: "HOURLY",
              rateAmount: 125,
              weeklyHourCap: 20,
              isInstantOffer: true,
              status: "PENDING",
              createdAt: new Date().toISOString()
            }
          ]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchOffers();
  }, []);

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Your Job Offers</h1>
          <p className="text-sm text-muted-foreground">Review and sign instantaneous contracts and project placements.</p>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading your offers...</div>
      ) : offers.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <FileText className="w-12 h-12 mx-auto text-muted-foreground opacity-50" />
          <h3 className="font-semibold text-lg">No active offers yet</h3>
          <p className="text-sm text-muted-foreground">When recruiters extend an offer, it will appear here instantly.</p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {offers.map((offer) => (
            <Card key={offer.id} className="hover:border-primary/50 transition-all">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-lg">{offer.roleTitle || offer.title || "Contract Offer"}</CardTitle>
                    {offer.isInstantOffer && (
                      <Badge variant="default" className="bg-amber-500 hover:bg-amber-600 gap-1 text-white">
                        <Zap className="w-3 h-3 fill-white" /> Instant Offer
                      </Badge>
                    )}
                  </div>
                  <CardDescription>Offer ID: {offer.id}</CardDescription>
                </div>
                <Badge variant={offer.status === "ACCEPTED" ? "default" : "secondary"}>
                  {offer.status}
                </Badge>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-3 gap-4 pt-4">
                <div className="flex items-center gap-2 text-sm">
                  <DollarSign className="w-4 h-4 text-emerald-500" />
                  <span>
                    <strong>Rate:</strong> ${offer.rateAmount || 100} / {offer.rateType === "DELIVERABLE" ? "deliverable" : "hr"}
                  </span>
                </div>
                {offer.weeklyHourCap && (
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="w-4 h-4 text-blue-500" />
                    <span>
                      <strong>Weekly Cap:</strong> {offer.weeklyHourCap} hrs/week
                    </span>
                  </div>
                )}
                <div className="text-sm text-muted-foreground flex items-center">
                  Issued: {new Date(offer.createdAt).toLocaleDateString()}
                </div>
              </CardContent>
              <CardFooter className="flex justify-end border-t bg-muted/20 px-6 py-3">
                <Button asChild size="sm">
                  <Link href={`/candidate/offers/${offer.id}`}>
                    Review & E-Sign <ArrowRight className="w-4 h-4 ml-2" />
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
