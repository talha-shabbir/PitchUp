-- AI reports about a player's game (6.7).
CREATE TABLE "PlayerAnalysis" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dataHash" TEXT NOT NULL,
    "report" JSONB,
    "failed" BOOLEAN NOT NULL DEFAULT false,
    "model" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerAnalysis_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PlayerAnalysis_userId_createdAt_idx" ON "PlayerAnalysis"("userId", "createdAt");

ALTER TABLE "PlayerAnalysis" ADD CONSTRAINT "PlayerAnalysis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
