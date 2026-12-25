-- AlterTable
ALTER TABLE "Candidate" ADD COLUMN     "countryCode" TEXT,
ADD COLUMN     "githubProfile" JSONB,
ADD COLUMN     "githubUrl" TEXT,
ADD COLUMN     "hourlyRateCents" INTEGER,
ADD COLUMN     "portfolioSignals" JSONB;

-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "allowedCountries" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "deviceRequirements" TEXT,
ADD COLUMN     "flatRateCents" INTEGER,
ADD COLUMN     "hourlyRateMaxCents" INTEGER,
ADD COLUMN     "hourlyRateMinCents" INTEGER,
ADD COLUMN     "instantOfferThreshold" DOUBLE PRECISION,
ADD COLUMN     "listingCategory" TEXT DEFAULT 'PROJECT',
ADD COLUMN     "referralBountyCents" INTEGER,
ADD COLUMN     "referralCapMultiplier" DOUBLE PRECISION DEFAULT 4.0,
ADD COLUMN     "referralPct" DOUBLE PRECISION DEFAULT 0.20;

-- AlterTable
ALTER TABLE "Interview" ADD COLUMN     "minDurationSeconds" INTEGER,
ADD COLUMN     "retakeCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reusableCredentialKey" TEXT,
ADD COLUMN     "tooShortFlag" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "whiteboardSnapshot" JSONB;

-- CreateTable
CREATE TABLE "CandidateCredential" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "credentialKey" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "interviewId" TEXT,
    "assessmentAttemptId" TEXT,
    "score" DOUBLE PRECISION NOT NULL,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "retakeCount" INTEGER NOT NULL DEFAULT 0,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobStep" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "stepType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "isCore" BOOLEAN NOT NULL DEFAULT false,
    "credentialKey" TEXT,
    "assessmentTemplateId" TEXT,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateStepCompletion" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobStepId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "reusedFromCredentialId" TEXT,
    "payload" JSONB,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateStepCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentTemplate" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "domain" TEXT,
    "description" TEXT NOT NULL,
    "credentialKey" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 30,
    "passingScore" DOUBLE PRECISION NOT NULL DEFAULT 70,
    "singleAttempt" BOOLEAN NOT NULL DEFAULT true,
    "disableCopyPaste" BOOLEAN NOT NULL DEFAULT true,
    "questions" JSONB NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssessmentTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentAttempt" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "responses" JSONB,
    "score" DOUBLE PRECISION,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "integrityFlags" JSONB,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMP(3),
    "gradedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssessmentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferralLink" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "referrerId" TEXT NOT NULL,
    "jobId" TEXT,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferralLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferralAttribution" (
    "id" TEXT NOT NULL,
    "referralLinkId" TEXT NOT NULL,
    "referredCandidateId" TEXT NOT NULL,
    "earningsCapCents" INTEGER,
    "totalPaidCents" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReferralAttribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReferralPayout" (
    "id" TEXT NOT NULL,
    "attributionId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "sourcePayoutId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferralPayout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "contractType" TEXT NOT NULL DEFAULT 'HOURLY',
    "isInstantOffer" BOOLEAN NOT NULL DEFAULT false,
    "hourlyRateCents" INTEGER,
    "weeklyHourCap" INTEGER,
    "deliverableRateCents" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "signedDocuments" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkTrial" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "fixedPayoutCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL DEFAULT 'OFFERED',
    "submissionPayload" JSONB,
    "reviewerNotes" TEXT,
    "deadlineAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkTrial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataProject" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "modality" TEXT NOT NULL DEFAULT 'RLHF_PREFERENCE',
    "description" TEXT NOT NULL,
    "requiredCredentialKey" TEXT,
    "minAriaScore" DOUBLE PRECISION DEFAULT 75,
    "payPerTaskCents" INTEGER NOT NULL DEFAULT 5000,
    "goldSetThreshold" DOUBLE PRECISION NOT NULL DEFAULT 0.85,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DataProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvaluationRubric" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL,
    "criteria" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvaluationRubric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskBatch" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "exportUrl" TEXT,
    "agreementScore" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskItem" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "externalRef" TEXT,
    "promptPayload" JSONB NOT NULL,
    "isGoldSet" BOOLEAN NOT NULL DEFAULT false,
    "goldExpected" JSONB,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskSubmission" (
    "id" TEXT NOT NULL,
    "taskItemId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "responsePayload" JSONB NOT NULL,
    "rubricScores" JSONB,
    "rationale" TEXT,
    "goldMatchScore" DOUBLE PRECISION,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "timeSpentSec" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeerReview" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "verdict" TEXT NOT NULL,
    "qualityScore" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PeerReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contract" (
    "id" TEXT NOT NULL,
    "offerId" TEXT,
    "candidateId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "contractType" TEXT NOT NULL DEFAULT 'HOURLY',
    "hourlyRateCents" INTEGER,
    "weeklyHourCap" INTEGER,
    "deliverableRateCents" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "towAcceptedAt" TIMESTAMP(3),
    "ciiaaAcceptedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdentityVerification" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'persona',
    "externalInquiryId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "verifiedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IdentityVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimeEntry" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL,
    "activeMinutes" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'WEB',
    "externalEventId" TEXT,
    "activityScore" DOUBLE PRECISION,
    "vpnBlocked" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TimeEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliverableSubmission" (
    "id" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "artifactUrl" TEXT,
    "payload" JSONB,
    "amountCents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "reviewedAt" TIMESTAMP(3),
    "reviewerNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliverableSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayoutBatch" (
    "id" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "cadence" TEXT NOT NULL DEFAULT 'WEEKLY_HOURLY',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "totalAmountCents" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayoutBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayoutLedger" (
    "id" TEXT NOT NULL,
    "batchId" TEXT,
    "candidateId" TEXT NOT NULL,
    "contractId" TEXT,
    "kind" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "provider" TEXT NOT NULL DEFAULT 'stripe_connect',
    "externalTransferId" TEXT,
    "holdUntil" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "failureReason" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayoutLedger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CandidateCredential_candidateId_idx" ON "CandidateCredential"("candidateId");

-- CreateIndex
CREATE INDEX "CandidateCredential_credentialKey_passed_idx" ON "CandidateCredential"("credentialKey", "passed");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateCredential_candidateId_credentialKey_key" ON "CandidateCredential"("candidateId", "credentialKey");

-- CreateIndex
CREATE INDEX "JobStep_jobId_idx" ON "JobStep"("jobId");

-- CreateIndex
CREATE INDEX "JobStep_credentialKey_idx" ON "JobStep"("credentialKey");

-- CreateIndex
CREATE UNIQUE INDEX "JobStep_jobId_stepOrder_key" ON "JobStep"("jobId", "stepOrder");

-- CreateIndex
CREATE INDEX "CandidateStepCompletion_candidateId_idx" ON "CandidateStepCompletion"("candidateId");

-- CreateIndex
CREATE INDEX "CandidateStepCompletion_jobStepId_idx" ON "CandidateStepCompletion"("jobStepId");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateStepCompletion_candidateId_jobStepId_key" ON "CandidateStepCompletion"("candidateId", "jobStepId");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentTemplate_slug_key" ON "AssessmentTemplate"("slug");

-- CreateIndex
CREATE INDEX "AssessmentTemplate_category_published_idx" ON "AssessmentTemplate"("category", "published");

-- CreateIndex
CREATE INDEX "AssessmentTemplate_credentialKey_idx" ON "AssessmentTemplate"("credentialKey");

-- CreateIndex
CREATE INDEX "AssessmentAttempt_candidateId_templateId_idx" ON "AssessmentAttempt"("candidateId", "templateId");

-- CreateIndex
CREATE INDEX "AssessmentAttempt_status_idx" ON "AssessmentAttempt"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ReferralLink_code_key" ON "ReferralLink"("code");

-- CreateIndex
CREATE INDEX "ReferralLink_referrerId_idx" ON "ReferralLink"("referrerId");

-- CreateIndex
CREATE INDEX "ReferralLink_jobId_idx" ON "ReferralLink"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "ReferralAttribution_referredCandidateId_key" ON "ReferralAttribution"("referredCandidateId");

-- CreateIndex
CREATE INDEX "ReferralAttribution_referralLinkId_idx" ON "ReferralAttribution"("referralLinkId");

-- CreateIndex
CREATE INDEX "ReferralPayout_attributionId_status_idx" ON "ReferralPayout"("attributionId", "status");

-- CreateIndex
CREATE INDEX "Offer_candidateId_status_idx" ON "Offer"("candidateId", "status");

-- CreateIndex
CREATE INDEX "Offer_jobId_idx" ON "Offer"("jobId");

-- CreateIndex
CREATE INDEX "WorkTrial_candidateId_status_idx" ON "WorkTrial"("candidateId", "status");

-- CreateIndex
CREATE INDEX "WorkTrial_jobId_idx" ON "WorkTrial"("jobId");

-- CreateIndex
CREATE INDEX "DataProject_companyId_status_idx" ON "DataProject"("companyId", "status");

-- CreateIndex
CREATE INDEX "DataProject_domain_idx" ON "DataProject"("domain");

-- CreateIndex
CREATE UNIQUE INDEX "EvaluationRubric_projectId_version_key" ON "EvaluationRubric"("projectId", "version");

-- CreateIndex
CREATE INDEX "TaskBatch_projectId_status_idx" ON "TaskBatch"("projectId", "status");

-- CreateIndex
CREATE INDEX "TaskItem_batchId_status_idx" ON "TaskItem"("batchId", "status");

-- CreateIndex
CREATE INDEX "TaskSubmission_taskItemId_idx" ON "TaskSubmission"("taskItemId");

-- CreateIndex
CREATE INDEX "TaskSubmission_candidateId_status_idx" ON "TaskSubmission"("candidateId", "status");

-- CreateIndex
CREATE INDEX "PeerReview_submissionId_idx" ON "PeerReview"("submissionId");

-- CreateIndex
CREATE INDEX "PeerReview_reviewerId_idx" ON "PeerReview"("reviewerId");

-- CreateIndex
CREATE UNIQUE INDEX "Contract_offerId_key" ON "Contract"("offerId");

-- CreateIndex
CREATE INDEX "Contract_candidateId_status_idx" ON "Contract"("candidateId", "status");

-- CreateIndex
CREATE INDEX "Contract_companyId_status_idx" ON "Contract"("companyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "IdentityVerification_externalInquiryId_key" ON "IdentityVerification"("externalInquiryId");

-- CreateIndex
CREATE INDEX "IdentityVerification_candidateId_status_idx" ON "IdentityVerification"("candidateId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "TimeEntry_externalEventId_key" ON "TimeEntry"("externalEventId");

-- CreateIndex
CREATE INDEX "TimeEntry_contractId_startedAt_idx" ON "TimeEntry"("contractId", "startedAt");

-- CreateIndex
CREATE INDEX "TimeEntry_status_idx" ON "TimeEntry"("status");

-- CreateIndex
CREATE INDEX "DeliverableSubmission_contractId_status_idx" ON "DeliverableSubmission"("contractId", "status");

-- CreateIndex
CREATE INDEX "PayoutBatch_periodStart_periodEnd_idx" ON "PayoutBatch"("periodStart", "periodEnd");

-- CreateIndex
CREATE UNIQUE INDEX "PayoutLedger_externalTransferId_key" ON "PayoutLedger"("externalTransferId");

-- CreateIndex
CREATE INDEX "PayoutLedger_candidateId_status_idx" ON "PayoutLedger"("candidateId", "status");

-- CreateIndex
CREATE INDEX "PayoutLedger_batchId_idx" ON "PayoutLedger"("batchId");

-- AddForeignKey
ALTER TABLE "CandidateCredential" ADD CONSTRAINT "CandidateCredential_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateCredential" ADD CONSTRAINT "CandidateCredential_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES "Interview"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobStep" ADD CONSTRAINT "JobStep_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobStep" ADD CONSTRAINT "JobStep_assessmentTemplateId_fkey" FOREIGN KEY ("assessmentTemplateId") REFERENCES "AssessmentTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateStepCompletion" ADD CONSTRAINT "CandidateStepCompletion_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateStepCompletion" ADD CONSTRAINT "CandidateStepCompletion_jobStepId_fkey" FOREIGN KEY ("jobStepId") REFERENCES "JobStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "AssessmentTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralLink" ADD CONSTRAINT "ReferralLink_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralLink" ADD CONSTRAINT "ReferralLink_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralAttribution" ADD CONSTRAINT "ReferralAttribution_referralLinkId_fkey" FOREIGN KEY ("referralLinkId") REFERENCES "ReferralLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralAttribution" ADD CONSTRAINT "ReferralAttribution_referredCandidateId_fkey" FOREIGN KEY ("referredCandidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReferralPayout" ADD CONSTRAINT "ReferralPayout_attributionId_fkey" FOREIGN KEY ("attributionId") REFERENCES "ReferralAttribution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkTrial" ADD CONSTRAINT "WorkTrial_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkTrial" ADD CONSTRAINT "WorkTrial_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataProject" ADD CONSTRAINT "DataProject_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationRubric" ADD CONSTRAINT "EvaluationRubric_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DataProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskBatch" ADD CONSTRAINT "TaskBatch_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DataProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskItem" ADD CONSTRAINT "TaskItem_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "TaskBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskSubmission" ADD CONSTRAINT "TaskSubmission_taskItemId_fkey" FOREIGN KEY ("taskItemId") REFERENCES "TaskItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskSubmission" ADD CONSTRAINT "TaskSubmission_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeerReview" ADD CONSTRAINT "PeerReview_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "TaskSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeerReview" ADD CONSTRAINT "PeerReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdentityVerification" ADD CONSTRAINT "IdentityVerification_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliverableSubmission" ADD CONSTRAINT "DeliverableSubmission_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutLedger" ADD CONSTRAINT "PayoutLedger_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "PayoutBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutLedger" ADD CONSTRAINT "PayoutLedger_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutLedger" ADD CONSTRAINT "PayoutLedger_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE SET NULL ON UPDATE CASCADE;

