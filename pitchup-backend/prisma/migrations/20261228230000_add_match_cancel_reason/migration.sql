-- Who cancelled a match and why. Older cancelled matches keep both empty.
ALTER TABLE "Match" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledByTeamId" TEXT;
