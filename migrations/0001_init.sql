-- CreateTable
CREATE TABLE "Market" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "state" TEXT NOT NULL DEFAULT 'PA',
    "county" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'research',
    "approvedAt" DATETIME,
    "approvedBy" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Municipality" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "marketId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "corridor" TEXT,
    "notes" TEXT,
    CONSTRAINT "Municipality_marketId_fkey" FOREIGN KEY ("marketId") REFERENCES "Market" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TrackProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "track" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "tractMin" REAL NOT NULL,
    "tractMax" REAL NOT NULL,
    "tractNotes" TEXT NOT NULL,
    "zoningPreference" TEXT NOT NULL,
    "infrastructure" TEXT NOT NULL,
    "yieldMin" INTEGER NOT NULL,
    "yieldMax" INTEGER NOT NULL,
    "lotSize" TEXT NOT NULL,
    "endHomePrice" TEXT NOT NULL,
    "locationDriver" TEXT NOT NULL,
    "dispositionRoutes" TEXT NOT NULL,
    "evidenceLabel" TEXT NOT NULL DEFAULT 'working_assumption'
);

-- CreateTable
CREATE TABLE "Parcel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parcelKey" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "county" TEXT NOT NULL,
    "parcelId" TEXT NOT NULL,
    "municipality" TEXT,
    "address" TEXT,
    "marketId" TEXT,
    "zoningIndication" TEXT,
    "zoningSource" TEXT,
    "zoningDate" DATETIME,
    "recordedAcres" REAL,
    "gisAcres" REAL,
    "surveyedAcres" REAL,
    "constrainedAcres" REAL,
    "netDevelopableLow" REAL,
    "netDevelopableHigh" REAL,
    "accessStatus" TEXT,
    "frontageStatus" TEXT,
    "utilityPath" TEXT,
    "environmentalFlags" TEXT,
    "geotechnicalFlags" TEXT,
    "preliminaryYieldLow" INTEGER,
    "preliminaryYieldHigh" INTEGER,
    "entitledYield" INTEGER,
    "recordedLots" INTEGER,
    "deliveredLots" INTEGER,
    "evidenceLabel" TEXT NOT NULL DEFAULT 'unverified',
    "sourceRegisterId" TEXT,
    "recordClass" TEXT NOT NULL DEFAULT 'live',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Parcel_marketId_fkey" FOREIGN KEY ("marketId") REFERENCES "Market" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Owner" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "ownerType" TEXT NOT NULL DEFAULT 'unknown',
    "parcelId" TEXT,
    "mailingAddress" TEXT,
    "authorityStatus" TEXT NOT NULL DEFAULT 'unverified',
    "authorityEvidence" TEXT,
    "entityOrEstateIndicator" TEXT,
    "taxIndicator" TEXT,
    "lienIndicator" TEXT,
    "contactRoute" TEXT,
    "contactPermissionStatus" TEXT NOT NULL DEFAULT 'unknown',
    "suppressionStatus" TEXT NOT NULL DEFAULT 'none',
    "verificationDate" DATETIME,
    "sourceName" TEXT,
    "notes" TEXT,
    CONSTRAINT "Owner_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contactId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "organization" TEXT,
    "role" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "ownerId" TEXT,
    "parcelId" TEXT,
    "permissionStatus" TEXT NOT NULL DEFAULT 'unknown',
    "permissionEvidence" TEXT,
    "preferredChannel" TEXT,
    "notes" TEXT,
    CONSTRAINT "Contact_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Contact_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Broker" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "brokerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "firmName" TEXT,
    "licenseStatus" TEXT NOT NULL DEFAULT 'unknown',
    "markets" TEXT,
    "tracks" TEXT,
    "submissionRoute" TEXT,
    "contactPermissionStatus" TEXT NOT NULL DEFAULT 'unknown',
    "verificationDate" DATETIME,
    "sourceName" TEXT,
    "notes" TEXT
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leadId" TEXT NOT NULL,
    "parcelId" TEXT NOT NULL,
    "marketId" TEXT,
    "track" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "sourceDate" DATETIME NOT NULL,
    "campaignId" TEXT,
    "stage" TEXT NOT NULL DEFAULT 'found',
    "screenResult" TEXT,
    "qualificationScore" INTEGER,
    "ownerId" TEXT,
    "brokerId" TEXT,
    "contactPermissionStatus" TEXT NOT NULL DEFAULT 'unknown',
    "nextStep" TEXT,
    "nextStepOwner" TEXT,
    "nextStepDate" DATETIME,
    "evidenceLabel" TEXT NOT NULL DEFAULT 'unverified',
    "recordClass" TEXT NOT NULL DEFAULT 'live',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Lead_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Lead_marketId_fkey" FOREIGN KEY ("marketId") REFERENCES "Market" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Lead_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Lead_brokerId_fkey" FOREIGN KEY ("brokerId") REFERENCES "Broker" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Opportunity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "opportunityId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "track" TEXT NOT NULL,
    "accountableAgent" TEXT NOT NULL,
    "decisionStatus" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Opportunity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Screening" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parcelId" TEXT NOT NULL,
    "leadId" TEXT,
    "trackFit" TEXT NOT NULL,
    "fatalFlaw" TEXT NOT NULL,
    "checklistJson" TEXT NOT NULL,
    "recommendation" TEXT NOT NULL,
    "screenedBy" TEXT NOT NULL,
    "screenedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "evidenceLabel" TEXT NOT NULL DEFAULT 'unverified',
    CONSTRAINT "Screening_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Screening_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Qualification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "parcelId" TEXT NOT NULL,
    "leadId" TEXT,
    "total" INTEGER NOT NULL,
    "band" TEXT NOT NULL,
    "itemsJson" TEXT NOT NULL,
    "missingJson" TEXT NOT NULL,
    "fatalOverride" BOOLEAN NOT NULL DEFAULT false,
    "scoredBy" TEXT NOT NULL,
    "scoredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Qualification_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Qualification_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Underwriting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "uwId" TEXT NOT NULL,
    "parcelId" TEXT NOT NULL,
    "opportunityId" TEXT,
    "track" TEXT NOT NULL,
    "modelName" TEXT NOT NULL,
    "modelVersion" TEXT NOT NULL,
    "inputsJson" TEXT NOT NULL,
    "outputsJson" TEXT NOT NULL,
    "recommendation" TEXT NOT NULL,
    "presentable" BOOLEAN NOT NULL DEFAULT false,
    "reviewer" TEXT,
    "reviewDate" DATETIME,
    "approvalId" TEXT,
    "recordClass" TEXT NOT NULL DEFAULT 'live',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Underwriting_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Underwriting_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Approval" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "approvalId" TEXT NOT NULL,
    "gate" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "scopeJson" TEXT NOT NULL,
    "scopeHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "requestedBy" TEXT NOT NULL,
    "approver" TEXT NOT NULL DEFAULT 'J. Barlek',
    "decidedAt" DATETIME,
    "expiresAt" DATETIME,
    "conditions" TEXT,
    "recordClass" TEXT NOT NULL DEFAULT 'live',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Outreach" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "outreachId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "leadId" TEXT,
    "parcelId" TEXT NOT NULL,
    "contactId" TEXT,
    "ownerId" TEXT,
    "channel" TEXT NOT NULL,
    "copyVersion" TEXT NOT NULL,
    "senderIdentity" TEXT NOT NULL,
    "approvalId" TEXT,
    "suppressionCheckedAt" DATETIME,
    "sentAt" DATETIME,
    "deliveryStatus" TEXT NOT NULL DEFAULT 'not_sent',
    "responseStatus" TEXT NOT NULL DEFAULT 'none',
    "optOutStatus" TEXT NOT NULL DEFAULT 'none',
    "nextStep" TEXT,
    "nextStepOwner" TEXT,
    "nextStepDate" DATETIME,
    "notes" TEXT,
    "recordClass" TEXT NOT NULL DEFAULT 'live',
    CONSTRAINT "Outreach_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Outreach_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Outreach_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Outreach_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "offerId" TEXT NOT NULL,
    "opportunityId" TEXT,
    "underwritingId" TEXT,
    "parcelId" TEXT NOT NULL,
    "buyerLegalName" TEXT NOT NULL,
    "sellerLegalName" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "deposit" REAL,
    "structure" TEXT NOT NULL,
    "contingencies" TEXT,
    "expirationDate" DATETIME,
    "closingDate" DATETIME,
    "brokerCompensation" TEXT,
    "formName" TEXT,
    "counselReviewStatus" TEXT NOT NULL DEFAULT 'not_reviewed',
    "approvalId" TEXT,
    "communicatedAt" DATETIME,
    "communicatedBy" TEXT,
    "result" TEXT NOT NULL DEFAULT 'draft',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Offer_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Offer_underwritingId_fkey" FOREIGN KEY ("underwritingId") REFERENCES "Underwriting" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Offer_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Contract" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contractId" TEXT NOT NULL,
    "offerId" TEXT,
    "opportunityId" TEXT,
    "contractType" TEXT NOT NULL,
    "buyerLegalName" TEXT NOT NULL,
    "sellerLegalName" TEXT NOT NULL,
    "parcelId" TEXT NOT NULL,
    "signedDate" DATETIME,
    "depositAmount" REAL,
    "depositReceiptStatus" TEXT NOT NULL DEFAULT 'not_received',
    "dueDiligenceDeadline" DATETIME,
    "entitlementDeadline" DATETIME,
    "extensionTerms" TEXT,
    "terminationTerms" TEXT,
    "titleStatus" TEXT NOT NULL DEFAULT 'not_ordered',
    "surveyStatus" TEXT NOT NULL DEFAULT 'not_ordered',
    "feasibilityStatus" TEXT NOT NULL DEFAULT 'not_started',
    "closingDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "documentId" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Contract_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Contract_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Contract_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Closing" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "closingId" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "parcelId" TEXT NOT NULL,
    "closingDate" DATETIME,
    "settlementProvider" TEXT,
    "titlePolicyStatus" TEXT NOT NULL DEFAULT 'pending',
    "fundsStatus" TEXT NOT NULL DEFAULT 'pending',
    "prorationsStatus" TEXT NOT NULL DEFAULT 'pending',
    "transferTaxStatus" TEXT NOT NULL DEFAULT 'pending',
    "recordingStatus" TEXT NOT NULL DEFAULT 'pending',
    "postClosingObligations" TEXT,
    "closedFileStatus" TEXT NOT NULL DEFAULT 'open',
    "lessonsLearned" TEXT,
    "notes" TEXT,
    CONSTRAINT "Closing_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "Contract" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Closing_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Buyer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "buyerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "buyerType" TEXT NOT NULL,
    "tracks" TEXT,
    "geographies" TEXT,
    "productTypes" TEXT,
    "criteria" TEXT,
    "priceBasis" TEXT,
    "takedownCapacity" TEXT,
    "decisionRoute" TEXT,
    "verificationSource" TEXT,
    "verificationDate" DATETIME,
    "confidentialityStatus" TEXT NOT NULL DEFAULT 'confidential',
    "status" TEXT NOT NULL DEFAULT 'unverified',
    "nextStep" TEXT,
    "nextStepOwner" TEXT,
    "nextStepDate" DATETIME,
    "notes" TEXT
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "dueDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'open',
    "linkedType" TEXT NOT NULL,
    "linkedId" TEXT NOT NULL,
    "notes" TEXT,
    "recordClass" TEXT NOT NULL DEFAULT 'live',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "docId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "linkedType" TEXT NOT NULL,
    "linkedId" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "sourceDate" DATETIME,
    "versionStatus" TEXT NOT NULL DEFAULT 'working',
    "retentionClass" TEXT NOT NULL DEFAULT 'deal_file',
    "url" TEXT,
    "hash" TEXT,
    "notes" TEXT,
    "parcelId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Document_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Suppression" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "suppressionId" TEXT NOT NULL,
    "personName" TEXT,
    "companyName" TEXT,
    "parcelKey" TEXT,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "channelScope" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "suppressedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewer" TEXT NOT NULL,
    "notes" TEXT
);

-- CreateTable
CREATE TABLE "SourceRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceId" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "datasetTitle" TEXT NOT NULL,
    "publisher" TEXT,
    "metadataDate" DATETIME,
    "retrievalDate" DATETIME NOT NULL,
    "agent" TEXT NOT NULL,
    "accessMethod" TEXT NOT NULL,
    "filters" TEXT,
    "layerNames" TEXT,
    "fieldsUsed" TEXT,
    "recordCount" INTEGER,
    "license" TEXT,
    "personalDataFields" TEXT,
    "attribution" TEXT,
    "fileName" TEXT,
    "fileFormat" TEXT,
    "fileSize" TEXT,
    "fileHash" TEXT,
    "crs" TEXT,
    "version" TEXT,
    "evidenceUse" TEXT NOT NULL,
    "confirmationNeeded" TEXT NOT NULL,
    "parcelId" TEXT,
    "notes" TEXT,
    "recordClass" TEXT NOT NULL DEFAULT 'live',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SourceRecord_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Evidence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sourceName" TEXT,
    "sourceDate" DATETIME,
    "reviewer" TEXT,
    "note" TEXT,
    "parcelId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Evidence_parcelId_fkey" FOREIGN KEY ("parcelId") REFERENCES "Parcel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Activity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "detailJson" TEXT,
    "gate" TEXT,
    "result" TEXT NOT NULL DEFAULT 'info'
);

-- CreateTable
CREATE TABLE "Agent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "division" TEXT NOT NULL,
    "reportsTo" TEXT NOT NULL,
    "primaryOutput" TEXT NOT NULL,
    "mission" TEXT NOT NULL,
    "playbookMd" TEXT NOT NULL,
    "skillsJson" TEXT NOT NULL,
    "queueStagesJson" TEXT NOT NULL,
    "isManager" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "Thread" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL DEFAULT 'agent',
    "title" TEXT NOT NULL,
    "agentSlug" TEXT,
    "leadId" TEXT,
    "underwritingId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Thread_agentSlug_fkey" FOREIGN KEY ("agentSlug") REFERENCES "Agent" ("slug") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "threadId" TEXT NOT NULL,
    "authorType" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'text',
    "body" TEXT NOT NULL,
    "transcript" TEXT,
    "scripted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Message_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "template" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'staged',
    "errorsJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "StagedRow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "batchId" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "dataJson" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'staged',
    "errorsJson" TEXT,
    CONSTRAINT "StagedRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ImportBatch" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Sequence" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" INTEGER NOT NULL DEFAULT 0
);

-- CreateIndex
CREATE UNIQUE INDEX "Market_state_county_key" ON "Market"("state", "county");

-- CreateIndex
CREATE UNIQUE INDEX "Municipality_marketId_name_key" ON "Municipality"("marketId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "TrackProfile_track_key" ON "TrackProfile"("track");

-- CreateIndex
CREATE UNIQUE INDEX "Parcel_parcelKey_key" ON "Parcel"("parcelKey");

-- CreateIndex
CREATE INDEX "Parcel_county_municipality_idx" ON "Parcel"("county", "municipality");

-- CreateIndex
CREATE INDEX "Parcel_recordClass_idx" ON "Parcel"("recordClass");

-- CreateIndex
CREATE UNIQUE INDEX "Owner_ownerId_key" ON "Owner"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Contact_contactId_key" ON "Contact"("contactId");

-- CreateIndex
CREATE UNIQUE INDEX "Broker_brokerId_key" ON "Broker"("brokerId");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_leadId_key" ON "Lead"("leadId");

-- CreateIndex
CREATE INDEX "Lead_stage_idx" ON "Lead"("stage");

-- CreateIndex
CREATE INDEX "Lead_track_idx" ON "Lead"("track");

-- CreateIndex
CREATE UNIQUE INDEX "Opportunity_opportunityId_key" ON "Opportunity"("opportunityId");

-- CreateIndex
CREATE UNIQUE INDEX "Underwriting_uwId_key" ON "Underwriting"("uwId");

-- CreateIndex
CREATE UNIQUE INDEX "Approval_approvalId_key" ON "Approval"("approvalId");

-- CreateIndex
CREATE INDEX "Approval_gate_subjectId_idx" ON "Approval"("gate", "subjectId");

-- CreateIndex
CREATE INDEX "Approval_status_idx" ON "Approval"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Outreach_outreachId_key" ON "Outreach"("outreachId");

-- CreateIndex
CREATE UNIQUE INDEX "Offer_offerId_key" ON "Offer"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "Contract_contractId_key" ON "Contract"("contractId");

-- CreateIndex
CREATE UNIQUE INDEX "Closing_closingId_key" ON "Closing"("closingId");

-- CreateIndex
CREATE UNIQUE INDEX "Buyer_buyerId_key" ON "Buyer"("buyerId");

-- CreateIndex
CREATE UNIQUE INDEX "Task_taskId_key" ON "Task"("taskId");

-- CreateIndex
CREATE INDEX "Task_owner_status_idx" ON "Task"("owner", "status");

-- CreateIndex
CREATE INDEX "Task_status_dueDate_idx" ON "Task"("status", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "Document_docId_key" ON "Document"("docId");

-- CreateIndex
CREATE UNIQUE INDEX "Suppression_suppressionId_key" ON "Suppression"("suppressionId");

-- CreateIndex
CREATE INDEX "Suppression_parcelKey_idx" ON "Suppression"("parcelKey");

-- CreateIndex
CREATE UNIQUE INDEX "SourceRecord_sourceId_key" ON "SourceRecord"("sourceId");

-- CreateIndex
CREATE INDEX "Evidence_entityType_entityId_idx" ON "Evidence"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "Evidence_field_label_idx" ON "Evidence"("field", "label");

-- CreateIndex
CREATE INDEX "Activity_at_idx" ON "Activity"("at");

-- CreateIndex
CREATE INDEX "Activity_result_idx" ON "Activity"("result");

-- CreateIndex
CREATE INDEX "Activity_entityType_entityId_idx" ON "Activity"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "Agent_slug_key" ON "Agent"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Agent_number_key" ON "Agent"("number");

-- CreateIndex
CREATE INDEX "Thread_updatedAt_idx" ON "Thread"("updatedAt");

-- CreateIndex
CREATE INDEX "Thread_agentSlug_idx" ON "Thread"("agentSlug");

-- CreateIndex
CREATE INDEX "Message_threadId_createdAt_idx" ON "Message"("threadId", "createdAt");

