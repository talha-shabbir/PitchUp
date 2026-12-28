-- AlterTable
ALTER TABLE "PlayerAnalysis" ADD COLUMN     "teamId" TEXT,
ALTER COLUMN "userId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "PlayerAnalysis_teamId_createdAt_idx" ON "PlayerAnalysis"("teamId", "createdAt");

-- AddForeignKey
ALTER TABLE "PlayerAnalysis" ADD CONSTRAINT "PlayerAnalysis_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
