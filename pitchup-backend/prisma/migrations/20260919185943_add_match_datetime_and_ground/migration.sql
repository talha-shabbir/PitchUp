/*
  Warnings:

  - Added the required column `ground` to the `MatchRequest` table without a default value. This is not possible if the table is not empty.
  - Added the required column `matchDateTime` to the `MatchRequest` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "MatchRequest" ADD COLUMN     "ground" TEXT NOT NULL,
ADD COLUMN     "matchDateTime" TIMESTAMP(3) NOT NULL;
