-- Last man stands, and retired out. Existing matches keep the normal rules.
ALTER TABLE "Match" ADD COLUMN     "lastManStands" BOOLEAN NOT NULL DEFAULT false;

-- empty when the last man bats alone
ALTER TABLE "Ball" ALTER COLUMN "nonStrikerId" DROP NOT NULL;

ALTER TABLE "Retirement" ADD COLUMN     "isOut" BOOLEAN NOT NULL DEFAULT false;
