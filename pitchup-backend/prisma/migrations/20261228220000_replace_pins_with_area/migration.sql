-- A written area and an optional maps link replace the map pin. The pin columns
-- were never used, so nothing is lost.
ALTER TABLE "Team" DROP COLUMN "homeDirections",
DROP COLUMN "homeLatitude",
DROP COLUMN "homeLongitude",
ADD COLUMN     "homeArea" TEXT,
ADD COLUMN     "homeMapsLink" TEXT;

ALTER TABLE "MatchRequest" DROP COLUMN "directions",
DROP COLUMN "latitude",
DROP COLUMN "longitude",
ADD COLUMN     "area" TEXT,
ADD COLUMN     "mapsLink" TEXT;
