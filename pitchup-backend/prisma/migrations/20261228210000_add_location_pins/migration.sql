-- AlterTable
ALTER TABLE "Team" ADD COLUMN     "homeDirections" TEXT,
ADD COLUMN     "homeLatitude" DOUBLE PRECISION,
ADD COLUMN     "homeLongitude" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "MatchRequest" ADD COLUMN     "directions" TEXT,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;
