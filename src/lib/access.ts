import { auth } from "./auth";
import { prisma } from "./db";

export class UnauthorizedError extends Error {
  constructor() {
    super("authentication required");
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor() {
    super("resource is not accessible to this account");
    this.name = "ForbiddenError";
  }
}

export async function requireUser() {
  const session = await auth();
  const githubUserId = session?.user?.githubUserId;
  if (!githubUserId) throw new UnauthorizedError();

  const user = await prisma.user.findUnique({ where: { githubUserId } });
  if (!user) throw new UnauthorizedError();
  return user;
}

export async function requireInstallationAccess(installationId: string) {
  const user = await requireUser();
  const installation = await prisma.installation.findFirst({
    where: { id: installationId, users: { some: { id: user.id } } },
  });
  if (!installation) throw new ForbiddenError();
  return installation;
}

export async function requireRepoAccess(repoId: string) {
  const user = await requireUser();
  const repo = await prisma.repo.findFirst({
    where: { id: repoId, installation: { users: { some: { id: user.id } } } },
    include: { installation: true },
  });
  if (!repo) throw new ForbiddenError();
  return repo;
}

export async function requireReviewAccess(reviewId: string) {
  const user = await requireUser();
  const review = await prisma.review.findFirst({
    where: {
      id: reviewId,
      pr: { repo: { installation: { users: { some: { id: user.id } } } } },
    },
    include: { pr: { include: { repo: true } } },
  });
  if (!review) throw new ForbiddenError();
  return review;
}
