import { prisma } from "./db";
import { PUBLIC_ONLY, requirePublicRepository } from "./public-repository";

export async function requirePublicJob(jobId: string) {
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { installation: true } });
  try {
    if (!job?.installation || job.installation.suspended || !job.repoFullName ||
        !["queued", "dispatched", "running"].includes(job.status)) throw new Error();
    await requirePublicRepository(job.installation.appInstallationId, job.repoFullName);
    return job;
  } catch {
    await prisma.$transaction(async (tx) => {
      const stopped = await tx.job.updateMany({
        where: { id: jobId, status: { in: ["queued", "dispatched", "running"] } },
        data: { status: "failed", error: PUBLIC_ONLY },
      });
      if (stopped.count) await tx.review.updateMany({
        where: { jobId }, data: { status: "failed", error: PUBLIC_ONLY, finishedAt: new Date() },
      });
    });
    throw new Error(PUBLIC_ONLY);
  }
}
