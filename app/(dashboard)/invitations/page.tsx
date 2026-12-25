"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Send,
  RotateCcw,
  XCircle,
  Clock,
  CheckCircle,
  AlertCircle,
  Mail,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Plus,
  Sparkles,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface Invitation {
  id: string;
  email?: string;
  token?: string;
  interviewUrl?: string;
  status: string;
  sentAt?: string;
  expiresAt: string;
  createdAt: string;
  candidate?: {
    id: string;
    fullName: string;
    email?: string;
  };
  job?: {
    id: string;
    title: string;
    company?: {
      name: string;
    };
  };
}

interface Candidate {
  id: string;
  fullName: string;
  email?: string;
}

interface Job {
  id: string;
  title: string;
  description?: string;
  jobSkills?: { skillName?: string; name?: string }[];
  company?: {
    name: string;
  };
}

interface Stats {
  total: number;
  pending: number;
  accepted: number;
  expired: number;
}

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive"; icon: React.ElementType }> = {
  PENDING: { label: "Pending", variant: "secondary", icon: Clock },
  SENT: { label: "Sent", variant: "secondary", icon: Send },
  OPENED: { label: "Opened", variant: "secondary", icon: Mail },
  ACCEPTED: { label: "Accepted", variant: "default", icon: CheckCircle },
  COMPLETED: { label: "Completed", variant: "default", icon: CheckCircle },
  EXPIRED: { label: "Expired", variant: "destructive", icon: AlertCircle },
  DECLINED: { label: "Revoked", variant: "outline", icon: XCircle },
};

export default function InvitationsPage() {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, pending: 0, accepted: 0, expired: 0 });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidateMode, setCandidateMode] = useState<"existing" | "new">("existing");
  const [jobMode, setJobMode] = useState<"existing" | "custom">("existing");

  const [selectedCandidateId, setSelectedCandidateId] = useState("");
  const [newCandidateName, setNewCandidateName] = useState("");
  const [newCandidateEmail, setNewCandidateEmail] = useState("");
  const [newCandidateResume, setNewCandidateResume] = useState("");
  const [newCandidateGithub, setNewCandidateGithub] = useState("");
  const [newCandidateSkills, setNewCandidateSkills] = useState("");

  const [selectedJobId, setSelectedJobId] = useState("");
  const [customJobTitle, setCustomJobTitle] = useState("");
  const [customJobDescription, setCustomJobDescription] = useState("");
  const [customSkillsRequired, setCustomSkillsRequired] = useState("");

  const [expiresInDays, setExpiresInDays] = useState("7");
  const [submitting, setSubmitting] = useState(false);
  const [successResult, setSuccessResult] = useState<{ interviewUrl: string; candidateName: string; jobTitle: string } | null>(null);

  useEffect(() => {
    fetchInvitations();
  }, [page, statusFilter]);

  async function fetchInvitations() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (statusFilter) params.set("status", statusFilter);
      const response = await apiFetch(`/api/invitations?${params}`);
      if (response.ok) {
        const data = await response.json();
        setInvitations(data.data || []);
        if (data.lifecycle) {
          setStats({
            total: data.lifecycle.totalSent || 0,
            pending: (data.lifecycle.statusCounts?.["PENDING"] || 0) + (data.lifecycle.statusCounts?.["SENT"] || 0),
            accepted: data.lifecycle.totalAccepted || 0,
            expired: data.lifecycle.expired || 0,
          });
        }
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (error) {
      console.error("Error fetching invitations:", error);
    } finally {
      setLoading(false);
    }
  }

  async function openInviteModal() {
    setIsModalOpen(true);
    setSuccessResult(null);
    try {
      const [candRes, jobRes] = await Promise.all([
        apiFetch("/api/candidates?limit=100"),
        apiFetch("/api/jobs?limit=100"),
      ]);
      if (candRes.ok) {
        const candData = await candRes.json();
        setCandidates(candData.data || candData.candidates || []);
      }
      if (jobRes.ok) {
        const jobData = await jobRes.json();
        setJobs(jobData.jobs || jobData.data || []);
      }
    } catch (err) {
      console.error("Failed to load candidates/jobs for modal", err);
    }
  }

  async function handleSendInvitation(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: Record<string, any> = {
        expiresInDays: parseInt(expiresInDays, 10) || 7,
      };

      if (candidateMode === "existing") {
        if (!selectedCandidateId) {
          toast.error("Please select an existing candidate");
          setSubmitting(false);
          return;
        }
        payload.candidateId = selectedCandidateId;
      } else {
        if (!newCandidateName || !newCandidateEmail) {
          toast.error("Candidate Name and Email are required");
          setSubmitting(false);
          return;
        }
        payload.candidateName = newCandidateName;
        payload.email = newCandidateEmail;
        payload.resumeText = newCandidateResume;
        payload.githubUrl = newCandidateGithub;
        payload.skills = newCandidateSkills;
      }

      if (jobMode === "existing") {
        if (selectedJobId) {
          payload.jobId = selectedJobId;
        }
      } else {
        if (!customJobTitle || !customJobDescription) {
          toast.error("Custom Job Title and Job Description are required");
          setSubmitting(false);
          return;
        }
        payload.customJobTitle = customJobTitle;
        payload.customJobDescription = customJobDescription;
        payload.customSkillsRequired = customSkillsRequired;
      }

      const response = await apiFetch("/api/interviews/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const data = await response.json();
        toast.success("Interview invitation created & sent successfully!");
        setSuccessResult({
          interviewUrl: data.interviewUrl || `${window.location.origin}/interview/accept?token=${data.token}`,
          candidateName: data.candidate?.fullName || newCandidateName || "Candidate",
          jobTitle: data.job?.title || customJobTitle || "AI Interview",
        });
        fetchInvitations();
      } else {
        const errData = await response.json();
        toast.error(errData.error || "Failed to create invitation");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to send invitation");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAction(id: string, action: "resend" | "revoke") {
    setActionLoading(id);
    try {
      const response = await apiFetch(`/api/invitations/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (response.ok) {
        toast.success(action === "resend" ? "Invitation resent" : "Invitation revoked");
        fetchInvitations();
      } else {
        const data = await response.json();
        toast.error(data.error || `Failed to ${action} invitation`);
      }
    } catch {
      toast.error(`Failed to ${action} invitation`);
    } finally {
      setActionLoading(null);
    }
  }

  function copyToClipboard(url?: string) {
    if (!url) return;
    navigator.clipboard.writeText(url);
    toast.success("Interview link copied to clipboard!");
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function isExpired(expiresAt: string) {
    return new Date(expiresAt) < new Date();
  }

  const selectedJobObj = jobs.find((j) => j.id === selectedJobId);

  return (
    <div className="max-w-6xl mx-auto px-6 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Invitations</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track and manage all candidate interview invitations with full JD and resume context
          </p>
        </div>
        <Button onClick={openInviteModal} className="gap-2">
          <Sparkles className="h-4 w-4" />
          Invite to AI Interview
        </Button>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total Sent</p>
            <p className="text-2xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Pending</p>
            <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Accepted</p>
            <p className="text-2xl font-bold text-green-600">{stats.accepted}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Expired</p>
            <p className="text-2xl font-bold text-red-600">{stats.expired}</p>
          </CardContent>
        </Card>
      </div>

      {/* Status Filter */}
      <div className="mb-4 flex items-center gap-2 flex-wrap">
        <Button
          variant={statusFilter === "" ? "default" : "outline"}
          size="sm"
          onClick={() => { setStatusFilter(""); setPage(1); }}
        >
          All
        </Button>
        {["SENT", "PENDING", "ACCEPTED", "EXPIRED", "DECLINED"].map((s) => (
          <Button
            key={s}
            variant={statusFilter === s ? "default" : "outline"}
            size="sm"
            onClick={() => { setStatusFilter(s); setPage(1); }}
          >
            {STATUS_CONFIG[s]?.label || s}
          </Button>
        ))}
      </div>

      {/* Invitations Table */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">
          Loading invitations...
        </div>
      ) : invitations.length === 0 ? (
        <div className="text-center py-12">
          <Mail className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
          <p className="text-muted-foreground mb-2">No invitations found</p>
          <p className="text-sm text-muted-foreground mb-4">
            Click &quot;Invite to AI Interview&quot; to invite your first candidate with full JD &amp; Resume context!
          </p>
          <Button onClick={openInviteModal} variant="outline" size="sm">
            <Plus className="h-4 w-4 mr-2" /> Send Invitation
          </Button>
        </div>
      ) : (
        <>
          <div className="border rounded-lg overflow-hidden bg-card">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr className="text-left text-sm">
                  <th className="px-4 py-3 font-medium">Candidate</th>
                  <th className="px-4 py-3 font-medium">Job</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Sent</th>
                  <th className="px-4 py-3 font-medium">Expires</th>
                  <th className="px-4 py-3 font-medium text-right">Actions / Link</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((invitation) => {
                  const config = STATUS_CONFIG[invitation.status] || STATUS_CONFIG.PENDING;
                  const StatusIcon = config.icon;
                  const candidateName =
                    invitation.candidate?.fullName ||
                    invitation.email ||
                    "Unknown";
                  const candidateEmail =
                    invitation.candidate?.email || invitation.email;
                  const expired = isExpired(invitation.expiresAt);
                  const canResend =
                    ["PENDING", "SENT", "EXPIRED"].includes(invitation.status) || expired;
                  const canRevoke =
                    ["PENDING", "SENT", "OPENED"].includes(invitation.status) && !expired;
                  const liveLink = invitation.interviewUrl || (invitation.token ? `${window.location.origin}/interview/accept?token=${invitation.token}` : "");

                  return (
                    <tr
                      key={invitation.id}
                      className="border-t hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-sm">{candidateName}</p>
                        {candidateEmail && (
                          <p className="text-xs text-muted-foreground">
                            {candidateEmail}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {invitation.job ? (
                          <div>
                            <p className="text-sm">{invitation.job.title}</p>
                            {invitation.job.company && (
                              <p className="text-xs text-muted-foreground">
                                {invitation.job.company.name}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground italic">
                            No job specified
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={config.variant} className="gap-1">
                          <StatusIcon className="h-3 w-3" />
                          {expired && invitation.status !== "EXPIRED"
                            ? "Expired"
                            : config.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {invitation.sentAt
                          ? formatDate(invitation.sentAt)
                          : formatDate(invitation.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {formatDate(invitation.expiresAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {liveLink && (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="gap-1 font-mono text-xs"
                              onClick={() => copyToClipboard(liveLink)}
                              title="Copy Live Interview Link"
                            >
                              <Copy className="h-3 w-3" />
                              Copy Link
                            </Button>
                          )}
                          {canResend && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={actionLoading === invitation.id}
                              onClick={() =>
                                handleAction(invitation.id, "resend")
                              }
                            >
                              <RotateCcw className="h-3.5 w-3.5 mr-1" />
                              Resend
                            </Button>
                          )}
                          {canRevoke && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              disabled={actionLoading === invitation.id}
                              onClick={() =>
                                handleAction(invitation.id, "revoke")
                              }
                            >
                              <XCircle className="h-3.5 w-3.5 mr-1" />
                              Revoke
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}

      {/* Invite Modal / Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className="bg-background border rounded-xl max-w-2xl w-full p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-4 border-b mb-6">
              <div>
                <h2 className="text-xl font-semibold flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-blue-500" />
                  Invite Candidate to AI Interview
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Aria (AI Interviewer) will receive full JD &amp; Resume context instantly.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-xl font-bold px-2 py-1"
              >
                &times;
              </button>
            </div>

            {successResult ? (
              <div className="space-y-6 py-4">
                <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 text-center">
                  <CheckCircle className="mx-auto h-10 w-10 text-green-500 mb-2" />
                  <h3 className="text-lg font-semibold text-green-700 dark:text-green-400">
                    Invitation Sent Successfully!
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    An email invitation has been sent to the candidate for <strong>{successResult.jobTitle}</strong>.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Copyable Live Interview Link</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={successResult.interviewUrl}
                      className="w-full px-3 py-2 bg-muted rounded-md text-sm font-mono border"
                    />
                    <Button
                      onClick={() => copyToClipboard(successResult.interviewUrl)}
                      className="gap-1 shrink-0"
                    >
                      <Copy className="h-4 w-4" /> Copy
                    </Button>
                    <Button
                      variant="outline"
                      className="shrink-0"
                      asChild
                    >
                      <a href={successResult.interviewUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    You can also copy this link anytime from your invitations table.
                  </p>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSuccessResult(null);
                      setIsModalOpen(false);
                    }}
                  >
                    Close
                  </Button>
                  <Button
                    onClick={() => {
                      setSuccessResult(null);
                    }}
                  >
                    Send Another Invitation
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSendInvitation} className="space-y-6">
                {/* Candidate Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Candidate</label>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        className={`px-2 py-1 rounded ${candidateMode === "existing" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                        onClick={() => setCandidateMode("existing")}
                      >
                        Existing Candidate
                      </button>
                      <button
                        type="button"
                        className={`px-2 py-1 rounded ${candidateMode === "new" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                        onClick={() => setCandidateMode("new")}
                      >
                        New Candidate (Paste Resume)
                      </button>
                    </div>
                  </div>

                  {candidateMode === "existing" ? (
                    <select
                      value={selectedCandidateId}
                      onChange={(e) => setSelectedCandidateId(e.target.value)}
                      className="w-full px-3 py-2 bg-background border rounded-md text-sm"
                    >
                      <option value="">-- Select Candidate --</option>
                      {candidates.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName} {c.email ? `(${c.email})` : ""}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="space-y-3 p-4 border rounded-lg bg-muted/20">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Candidate Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="Jane Doe"
                            value={newCandidateName}
                            onChange={(e) => setNewCandidateName(e.target.value)}
                            className="w-full mt-1 px-3 py-1.5 bg-background border rounded-md text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Email Address *</label>
                          <input
                            type="email"
                            required
                            placeholder="jane@example.com"
                            value={newCandidateEmail}
                            onChange={(e) => setNewCandidateEmail(e.target.value)}
                            className="w-full mt-1 px-3 py-1.5 bg-background border rounded-md text-sm"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">GitHub URL</label>
                          <input
                            type="url"
                            placeholder="https://github.com/janedoe"
                            value={newCandidateGithub}
                            onChange={(e) => setNewCandidateGithub(e.target.value)}
                            className="w-full mt-1 px-3 py-1.5 bg-background border rounded-md text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground">Skills (Comma-separated)</label>
                          <input
                            type="text"
                            placeholder="React, TypeScript, Node.js"
                            value={newCandidateSkills}
                            onChange={(e) => setNewCandidateSkills(e.target.value)}
                            className="w-full mt-1 px-3 py-1.5 bg-background border rounded-md text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Paste Resume Text</label>
                        <textarea
                          rows={3}
                          placeholder="Paste full resume text here so Aria has complete context..."
                          value={newCandidateResume}
                          onChange={(e) => setNewCandidateResume(e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 bg-background border rounded-md text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Job / JD Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Job Description &amp; Role</label>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        className={`px-2 py-1 rounded ${jobMode === "existing" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                        onClick={() => setJobMode("existing")}
                      >
                        Existing Job / JD
                      </button>
                      <button
                        type="button"
                        className={`px-2 py-1 rounded ${jobMode === "custom" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                        onClick={() => setJobMode("custom")}
                      >
                        Custom Role &amp; JD
                      </button>
                    </div>
                  </div>

                  {jobMode === "existing" ? (
                    <div className="space-y-2">
                      <select
                        value={selectedJobId}
                        onChange={(e) => setSelectedJobId(e.target.value)}
                        className="w-full px-3 py-2 bg-background border rounded-md text-sm"
                      >
                        <option value="">-- Select Job Role (Optional) --</option>
                        {jobs.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.title} {j.company?.name ? `(${j.company.name})` : ""}
                          </option>
                        ))}
                      </select>

                      {selectedJobObj && (
                        <div className="p-3 border rounded-md bg-muted/30 text-xs space-y-1">
                          <p className="font-semibold">{selectedJobObj.title}</p>
                          <p className="text-muted-foreground line-clamp-2">
                            {selectedJobObj.description || "No description provided."}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 p-4 border rounded-lg bg-muted/20">
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Job Title *</label>
                        <input
                          type="text"
                          required
                          placeholder="Senior AI Engineer"
                          value={customJobTitle}
                          onChange={(e) => setCustomJobTitle(e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 bg-background border rounded-md text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Full Job Description *</label>
                        <textarea
                          rows={3}
                          required
                          placeholder="Describe responsibilities, tech stack, and evaluation criteria..."
                          value={customJobDescription}
                          onChange={(e) => setCustomJobDescription(e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 bg-background border rounded-md text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Required Skills (Comma-separated)</label>
                        <input
                          type="text"
                          placeholder="Python, PyTorch, LLMs"
                          value={customSkillsRequired}
                          onChange={(e) => setCustomSkillsRequired(e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 bg-background border rounded-md text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Expiration */}
                <div>
                  <label className="text-sm font-medium">Link Expiration</label>
                  <select
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-background border rounded-md text-sm"
                  >
                    <option value="3">3 Days</option>
                    <option value="7">7 Days (Default)</option>
                    <option value="14">14 Days</option>
                    <option value="30">30 Days</option>
                  </select>
                </div>

                {/* Footer Buttons */}
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsModalOpen(false)}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting} className="gap-2">
                    {submitting ? "Sending..." : "Send Invitation & Generate Link"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
