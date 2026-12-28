-- CreateEnum
CREATE TYPE "ResultMargin" AS ENUM ('RUNS', 'WICKETS');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'RESULT_ENTERED';
ALTER TYPE "NotificationType" ADD VALUE 'RESULT_REJECTED';

-- CreateTable
CREATE TABLE "MatchResult" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "enteredByTeamId" TEXT NOT NULL,
    "winnerTeamId" TEXT,
    "margin" INTEGER,
    "marginType" "ResultMargin",
    "hostRuns" INTEGER,
    "hostWickets" INTEGER,
    "hostBalls" INTEGER,
    "awayRuns" INTEGER,
    "awayWickets" INTEGER,
    "awayBalls" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),

    CONSTRAINT "MatchResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MatchResult_matchId_key" ON "MatchResult"("matchId");

-- AddForeignKey
ALTER TABLE "MatchResult" ADD CONSTRAINT "MatchResult_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

