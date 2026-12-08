-- Chat no longer needs cookie consent, so new conversations have no consent record. Run once before deploying that change.
ALTER TABLE public."ChatConversation" ALTER COLUMN "consentId" DROP NOT NULL;
