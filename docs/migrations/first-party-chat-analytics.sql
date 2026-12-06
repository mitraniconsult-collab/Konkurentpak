-- CreateTable
CREATE TABLE "ChatConversation" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "consentId" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'bg',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "needsReply" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "x" INTEGER,
    "y" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChatConversation_tokenHash_key" ON "ChatConversation"("tokenHash");

-- CreateIndex
CREATE INDEX "ChatConversation_status_updatedAt_idx" ON "ChatConversation"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "ChatConversation_expiresAt_idx" ON "ChatConversation"("expiresAt");

-- CreateIndex
CREATE INDEX "ChatMessage_conversationId_createdAt_idx" ON "ChatMessage"("conversationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChatMessage_conversationId_clientId_key" ON "ChatMessage"("conversationId", "clientId");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_createdAt_idx" ON "AnalyticsEvent"("createdAt");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_path_type_createdAt_idx" ON "AnalyticsEvent"("path", "type", "createdAt");

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ChatConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "ChatConversation" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ChatConversation" FROM anon, authenticated;

ALTER TABLE "ChatMessage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ChatMessage" FROM anon, authenticated;

ALTER TABLE "AnalyticsEvent" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "AnalyticsEvent" FROM anon, authenticated;

ALTER TABLE "ChatConversation" ADD CONSTRAINT "chat_status_check" CHECK (status IN ('OPEN','CLOSED'));
ALTER TABLE "ChatMessage" ADD CONSTRAINT "chat_author_check" CHECK (author IN ('VISITOR','STAFF'));
ALTER TABLE "ChatMessage" ADD CONSTRAINT "chat_body_check" CHECK (length(body) BETWEEN 1 AND 2000);
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "analytics_type_check" CHECK (type IN ('pageview','click','quote_open','quote_sent','chat_open'));
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "analytics_grid_check" CHECK ((type='click' AND x IS NOT NULL AND y IS NOT NULL AND x BETWEEN 0 AND 9 AND y BETWEEN 0 AND 9) OR (type<>'click' AND x IS NULL AND y IS NULL));
-- Additional defense for existing deployments of the first grid constraint.
ALTER TABLE "AnalyticsEvent" ADD CONSTRAINT "analytics_click_cells_required" CHECK (type<>'click' OR (x IS NOT NULL AND y IS NOT NULL));
ALTER TABLE "ChatConversation" ADD COLUMN environment TEXT NOT NULL DEFAULT 'preview';
ALTER TABLE "AnalyticsEvent" ADD COLUMN environment TEXT NOT NULL DEFAULT 'preview';

ALTER TABLE "ConsentRecord" ADD COLUMN environment TEXT NOT NULL DEFAULT 'preview';
