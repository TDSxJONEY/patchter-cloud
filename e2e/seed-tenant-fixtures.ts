import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

const databaseUrl = process.env.E2E_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("E2E_DATABASE_URL or DATABASE_URL is required");

const prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: databaseUrl }) });

async function main() {
  const userA = await prisma.user.upsert({
    where: { githubUserId: "e2e-github-user-a" },
    update: { login: "e2e-user-a" },
    create: { githubUserId: "e2e-github-user-a", login: "e2e-user-a" },
  });
  const userB = await prisma.user.upsert({
    where: { githubUserId: "e2e-github-user-b" },
    update: { login: "e2e-user-b" },
    create: { githubUserId: "e2e-github-user-b", login: "e2e-user-b" },
  });
  const installationA = await prisma.installation.upsert({
    where: { appInstallationId: "e2e-installation-a" },
    update: { accountLogin: "e2e-user-a", users: { set: [{ id: userA.id }] } },
    create: {
      appInstallationId: "e2e-installation-a",
      accountLogin: "e2e-user-a",
      users: { connect: { id: userA.id } },
    },
  });
  await prisma.installation.upsert({
    where: { appInstallationId: "e2e-installation-b" },
    update: { accountLogin: "e2e-user-b", users: { set: [{ id: userB.id }] } },
    create: {
      appInstallationId: "e2e-installation-b",
      accountLogin: "e2e-user-b",
      users: { connect: { id: userB.id } },
    },
  });
  const repo = await prisma.repo.upsert({
    where: { installationId_fullName: { installationId: installationA.id, fullName: "e2e-user-a/private-repo" } },
    update: { enabled: true },
    create: {
      installationId: installationA.id,
      fullName: "e2e-user-a/private-repo",
    },
  });
  const pullRequest = await prisma.pullRequest.upsert({
    where: { repoId_number: { repoId: repo.id, number: 1 } },
    update: { title: "E2E tenant isolation fixture" },
    create: {
      repoId: repo.id,
      number: 1,
      headSha: "e2e-head-sha",
      title: "E2E tenant isolation fixture",
    },
  });
  const review = await prisma.review.upsert({
    where: { id: "e2e-review-user-a" },
    update: { prId: pullRequest.id, status: "success", summary: "E2E fixture" },
    create: {
      id: "e2e-review-user-a",
      prId: pullRequest.id,
      status: "success",
      summary: "E2E fixture",
    },
  });
  const callbackJob = await prisma.job.upsert({
    where: { id: "e2e-callback-job" },
    update: {
      deliveryId: "e2e-callback-delivery",
      installationId: installationA.id,
      status: "running",
      error: null,
      manifestConsumed: true,
    },
    create: {
      id: "e2e-callback-job",
      deliveryId: "e2e-callback-delivery",
      event: "pull_request",
      repoFullName: "e2e-user-a/private-repo",
      prNumber: 1,
      headSha: "e2e-head-sha",
      installationId: installationA.id,
      status: "running",
      manifestConsumed: true,
    },
  });
  await prisma.review.update({
    where: { id: review.id },
    data: { jobId: callbackJob.id, status: "queued" },
  });

  console.log(JSON.stringify({ userA: userA.id, userB: userB.id, reviewA: review.id, callbackJob: callbackJob.id }));
}

main().finally(() => prisma.$disconnect());
