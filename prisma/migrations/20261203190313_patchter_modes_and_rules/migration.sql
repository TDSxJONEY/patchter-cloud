-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'review',
ADD COLUMN     "question" TEXT;

-- AlterTable
ALTER TABLE "Repo" ADD COLUMN     "customInstructions" TEXT,
ADD COLUMN     "ignorePaths" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "strictness" TEXT NOT NULL DEFAULT 'balanced';

-- AlterTable
ALTER TABLE "Review" ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'review',
ADD COLUMN     "trigger" TEXT NOT NULL DEFAULT 'pr';
