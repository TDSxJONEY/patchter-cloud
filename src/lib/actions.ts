/** Server actions for dashboard mutations (called from server-action forms). */
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "./db";

export async function toggleRepoEnabled(repoId: string, enabled: boolean): Promise<void> {
  await prisma.repo.update({ where: { id: repoId }, data: { enabled } });
  revalidatePath("/dashboard");
}