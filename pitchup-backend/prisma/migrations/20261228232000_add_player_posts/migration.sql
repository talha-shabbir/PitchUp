-- Captains who are short of players, and the players who offer to play.
CREATE TYPE "OfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

ALTER TYPE "NotificationType" ADD VALUE 'PLAYER_OFFER';
ALTER TYPE "NotificationType" ADD VALUE 'PLAYER_ACCEPTED';
ALTER TYPE "NotificationType" ADD VALUE 'PLAYER_DECLINED';

CREATE TABLE "PlayerPost" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "playersNeeded" INTEGER NOT NULL,
    "role" "Role",
    "note" TEXT,
    "status" "Status" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerPost_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlayerOffer" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "OfferStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerOffer_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PlayerPost_matchId_idx" ON "PlayerPost"("matchId");
CREATE UNIQUE INDEX "PlayerPost_teamId_matchId_key" ON "PlayerPost"("teamId", "matchId");
CREATE INDEX "PlayerOffer_userId_idx" ON "PlayerOffer"("userId");
CREATE UNIQUE INDEX "PlayerOffer_postId_userId_key" ON "PlayerOffer"("postId", "userId");

ALTER TABLE "PlayerPost" ADD CONSTRAINT "PlayerPost_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerPost" ADD CONSTRAINT "PlayerPost_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerOffer" ADD CONSTRAINT "PlayerOffer_postId_fkey" FOREIGN KEY ("postId") REFERENCES "PlayerPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerOffer" ADD CONSTRAINT "PlayerOffer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
