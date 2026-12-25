"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { FileCheck, ShieldCheck, CheckCircle2, AlertTriangle, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface OfferDetail {
  id: string;
  roleTitle?: string;
  rateType?: string;
  rateAmount?: number;
  weeklyHourCap?: number;
  contractTerms?: string;
  status?: string;
}

export default function OfferDetailPage() {
  const params = useParams();
  const router = useRouter();
  const offerId = params?.id as string;

  const [offer, setOffer] = useState<OfferDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [towChecked, setTowChecked] = useState(false);
  const [ciiaaChecked, setCiiaaChecked] = useState(false);
  const [dataLicenseChecked, setDataLicenseChecked] = useState(false);

  useEffect(() => {
    async function fetchOffer() {
      try {
        const res = await apiFetch("/api/offers");
        const data = res.ok ? await res.json() : null;
        if (data) {
          const list = Array.isArray(data) ? data : data.offers || [];
          const found = list.find((o: OfferDetail) => o.id === offerId);
          setOffer(found || {
            id: offerId,
            roleTitle: "Senior AI Training Specialist",
            rateType: "HOURLY",
            rateAmount: 125,
            weeklyHourCap: 20,
            contractTerms: "This contract governs your freelance expert contribution to Think5.ai AI training workloads. You agree to deliver high-fidelity annotations, rubric evaluations, and adhere strictly to confidentiality standards.",
            status: "PENDING"
          });
        }
      } catch (err) {
        console.error(err);
        setError("Failed to fetch offer details.");
      } finally {
        setLoading(false);
      }
    }
    fetchOffer();
  }, [offerId]);

  const handleAction = async (action: "ACCEPT" | "DECLINE") => {
    if (action === "ACCEPT" && (!towChecked || !ciiaaChecked || !dataLicenseChecked)) {
      setError("Please check all mandatory compliance agreements before signing.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId, action, agreementChecked: { tow: towChecked, ciiaa: ciiaaChecked, dataLicense: dataLicenseChecked } }),
      });
      if (res.ok) {
        router.push("/candidate/offers");
      } else {
        setError("Failed to update offer status.");
      }
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading offer details...</div>;
  }

  return (
    <div className="container max-w-3xl py-8 space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/candidate/offers">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Offers
          </Link>
        </Button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive text-destructive flex items-center gap-2">
          <AlertTriangle className="h-5 w-5" />
          <div>
            <p className="font-semibold">Action Required</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl flex items-center gap-2">
              <FileCheck className="w-6 h-6 text-primary" /> {offer?.roleTitle || "Offer Agreement"}
            </CardTitle>
            <span className="text-xs font-mono bg-secondary px-2 py-1 rounded">ID: {offer?.id}</span>
          </div>
          <CardDescription>Review the official terms and complete required statutory compliance checks.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4 bg-muted/30 p-4 rounded-xl border">
            <div>
              <p className="text-xs text-muted-foreground">Compensation Rate</p>
              <p className="font-semibold text-base">${offer?.rateAmount || 100} / {offer?.rateType === "DELIVERABLE" ? "deliverable" : "hr"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Weekly Capacity</p>
              <p className="font-semibold text-base">{offer?.weeklyHourCap || 20} hours max</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Status</p>
              <p className="font-semibold text-base text-amber-600">{offer?.status || "PENDING"}</p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Contract Terms & Scope</h3>
            <div className="p-4 rounded-lg bg-secondary/30 border text-sm leading-relaxed text-muted-foreground max-h-48 overflow-y-auto">
              {offer?.contractTerms}
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" /> Mandatory Compliance & Onboarding Checkboxes
            </h3>

            <div className="flex items-start space-x-3">
              <Checkbox id="tow" checked={towChecked} onCheckedChange={(c) => setTowChecked(c === true)} />
              <label htmlFor="tow" className="text-sm leading-tight cursor-pointer">
                <strong>Terms of Work (ToW):</strong> I agree to abide by the platform code of conduct, accurate timekeeping standards, and quality benchmarks.
              </label>
            </div>

            <div className="flex items-start space-x-3">
              <Checkbox id="ciiaa" checked={ciiaaChecked} onCheckedChange={(c) => setCiiaaChecked(c === true)} />
              <label htmlFor="ciiaa" className="text-sm leading-tight cursor-pointer">
                <strong>CIIAA (Confidential Information & Inventions Assignment Agreement):</strong> I assign all generated AI training data IP to the platform client as specified.
              </label>
            </div>

            <div className="flex items-start space-x-3">
              <Checkbox id="datalicense" checked={dataLicenseChecked} onCheckedChange={(c) => setDataLicenseChecked(c === true)} />
              <label htmlFor="datalicense" className="text-sm leading-tight cursor-pointer">
                <strong>Data License & Privacy Protocol:</strong> I agree not to export, leak, or retain any proprietary models or datasets outside authorized environments.
              </label>
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-between border-t px-6 py-4">
          <Button variant="outline" onClick={() => handleAction("DECLINE")} disabled={submitting}>
            Decline Offer
          </Button>
          <Button onClick={() => handleAction("ACCEPT")} disabled={submitting || !towChecked || !ciiaaChecked || !dataLicenseChecked}>
            <CheckCircle2 className="w-4 h-4 mr-2" /> {submitting ? "Processing..." : "Accept & E-Sign Offer"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
