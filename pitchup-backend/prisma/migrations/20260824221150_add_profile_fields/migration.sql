-- CreateEnum
CREATE TYPE "SkillLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'PROFESSIONAL');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('BATSMAN', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER');

-- CreateEnum
CREATE TYPE "PreferredFormat" AS ENUM ('T20', 'ODI', 'TEST', 'TAPE_BALL');

-- AlterTable
ALTER TABLE "Team" ADD COLUMN     "city" TEXT,
ADD COLUMN     "homeGround" TEXT,
ADD COLUMN     "preferredFormat" "PreferredFormat",
ADD COLUMN     "skillLevel" "SkillLevel";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "city" TEXT,
ADD COLUMN     "preferredFormat" "PreferredFormat",
ADD COLUMN     "role" "Role",
ADD COLUMN     "skillLevel" "SkillLevel";
