-- AlterTable
ALTER TABLE "bets" ADD COLUMN "publicly_verifiable" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "bets" ADD COLUMN "verification_note" TEXT;
