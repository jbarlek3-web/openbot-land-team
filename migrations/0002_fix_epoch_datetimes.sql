-- Convert DateTime values stored as epoch-millisecond integers to ISO-8601 text.
--
-- scripts/export-d1-seed.mjs (before this fix) wrote Date values as
-- getTime() integers. Prisma's D1 adapter cannot read those back
-- (P2023 "Could not convert value ... to type DateTime"), which breaks
-- /messages (Thread/Message) and any other page that reads a seeded date.
-- Idempotent: only integer-typed values are touched; NULLs and ISO text
-- are left alone. Apply with: npm run db:d1:migrate:remote
UPDATE "Market" SET "approvedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "approvedAt" / 1000.0, 'unixepoch') WHERE typeof("approvedAt") = 'integer';
UPDATE "Market" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Parcel" SET "zoningDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "zoningDate" / 1000.0, 'unixepoch') WHERE typeof("zoningDate") = 'integer';
UPDATE "Parcel" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Parcel" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "updatedAt" / 1000.0, 'unixepoch') WHERE typeof("updatedAt") = 'integer';
UPDATE "Owner" SET "verificationDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "verificationDate" / 1000.0, 'unixepoch') WHERE typeof("verificationDate") = 'integer';
UPDATE "Broker" SET "verificationDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "verificationDate" / 1000.0, 'unixepoch') WHERE typeof("verificationDate") = 'integer';
UPDATE "Lead" SET "sourceDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "sourceDate" / 1000.0, 'unixepoch') WHERE typeof("sourceDate") = 'integer';
UPDATE "Lead" SET "nextStepDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "nextStepDate" / 1000.0, 'unixepoch') WHERE typeof("nextStepDate") = 'integer';
UPDATE "Lead" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Lead" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "updatedAt" / 1000.0, 'unixepoch') WHERE typeof("updatedAt") = 'integer';
UPDATE "Opportunity" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Screening" SET "screenedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "screenedAt" / 1000.0, 'unixepoch') WHERE typeof("screenedAt") = 'integer';
UPDATE "Qualification" SET "scoredAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "scoredAt" / 1000.0, 'unixepoch') WHERE typeof("scoredAt") = 'integer';
UPDATE "Underwriting" SET "reviewDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "reviewDate" / 1000.0, 'unixepoch') WHERE typeof("reviewDate") = 'integer';
UPDATE "Underwriting" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Approval" SET "decidedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "decidedAt" / 1000.0, 'unixepoch') WHERE typeof("decidedAt") = 'integer';
UPDATE "Approval" SET "expiresAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "expiresAt" / 1000.0, 'unixepoch') WHERE typeof("expiresAt") = 'integer';
UPDATE "Approval" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Outreach" SET "suppressionCheckedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "suppressionCheckedAt" / 1000.0, 'unixepoch') WHERE typeof("suppressionCheckedAt") = 'integer';
UPDATE "Outreach" SET "sentAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "sentAt" / 1000.0, 'unixepoch') WHERE typeof("sentAt") = 'integer';
UPDATE "Outreach" SET "nextStepDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "nextStepDate" / 1000.0, 'unixepoch') WHERE typeof("nextStepDate") = 'integer';
UPDATE "Offer" SET "expirationDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "expirationDate" / 1000.0, 'unixepoch') WHERE typeof("expirationDate") = 'integer';
UPDATE "Offer" SET "closingDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "closingDate" / 1000.0, 'unixepoch') WHERE typeof("closingDate") = 'integer';
UPDATE "Offer" SET "communicatedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "communicatedAt" / 1000.0, 'unixepoch') WHERE typeof("communicatedAt") = 'integer';
UPDATE "Offer" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Contract" SET "signedDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "signedDate" / 1000.0, 'unixepoch') WHERE typeof("signedDate") = 'integer';
UPDATE "Contract" SET "dueDiligenceDeadline" = strftime('%Y-%m-%dT%H:%M:%fZ', "dueDiligenceDeadline" / 1000.0, 'unixepoch') WHERE typeof("dueDiligenceDeadline") = 'integer';
UPDATE "Contract" SET "entitlementDeadline" = strftime('%Y-%m-%dT%H:%M:%fZ', "entitlementDeadline" / 1000.0, 'unixepoch') WHERE typeof("entitlementDeadline") = 'integer';
UPDATE "Contract" SET "closingDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "closingDate" / 1000.0, 'unixepoch') WHERE typeof("closingDate") = 'integer';
UPDATE "Contract" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Closing" SET "closingDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "closingDate" / 1000.0, 'unixepoch') WHERE typeof("closingDate") = 'integer';
UPDATE "Buyer" SET "verificationDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "verificationDate" / 1000.0, 'unixepoch') WHERE typeof("verificationDate") = 'integer';
UPDATE "Buyer" SET "nextStepDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "nextStepDate" / 1000.0, 'unixepoch') WHERE typeof("nextStepDate") = 'integer';
UPDATE "Task" SET "dueDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "dueDate" / 1000.0, 'unixepoch') WHERE typeof("dueDate") = 'integer';
UPDATE "Task" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Document" SET "sourceDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "sourceDate" / 1000.0, 'unixepoch') WHERE typeof("sourceDate") = 'integer';
UPDATE "Document" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Suppression" SET "suppressedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "suppressedAt" / 1000.0, 'unixepoch') WHERE typeof("suppressedAt") = 'integer';
UPDATE "SourceRecord" SET "metadataDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "metadataDate" / 1000.0, 'unixepoch') WHERE typeof("metadataDate") = 'integer';
UPDATE "SourceRecord" SET "retrievalDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "retrievalDate" / 1000.0, 'unixepoch') WHERE typeof("retrievalDate") = 'integer';
UPDATE "SourceRecord" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Evidence" SET "sourceDate" = strftime('%Y-%m-%dT%H:%M:%fZ', "sourceDate" / 1000.0, 'unixepoch') WHERE typeof("sourceDate") = 'integer';
UPDATE "Evidence" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Activity" SET "at" = strftime('%Y-%m-%dT%H:%M:%fZ', "at" / 1000.0, 'unixepoch') WHERE typeof("at") = 'integer';
UPDATE "Thread" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "Thread" SET "updatedAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "updatedAt" / 1000.0, 'unixepoch') WHERE typeof("updatedAt") = 'integer';
UPDATE "Message" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
UPDATE "ImportBatch" SET "createdAt" = strftime('%Y-%m-%dT%H:%M:%fZ', "createdAt" / 1000.0, 'unixepoch') WHERE typeof("createdAt") = 'integer';
