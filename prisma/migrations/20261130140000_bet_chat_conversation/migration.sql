-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN "betId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_betId_key" ON "Conversation"("betId");
