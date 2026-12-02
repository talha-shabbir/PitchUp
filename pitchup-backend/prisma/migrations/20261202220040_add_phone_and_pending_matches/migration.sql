-- AlterTable
ALTER TABLE "Match" ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "phone" TEXT;
