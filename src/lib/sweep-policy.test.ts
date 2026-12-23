import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/cron/sweep/route";
const mocks = vi.hoisted(() => ({
  findMany: vi.fn(), update: vi.fn(), dispatch: vi.fn(), enabled: vi.fn(),
}));
vi.mock("./db", () => ({ prisma: { job: { findMany: mocks.findMany, update: mocks.update } } }));
vi.mock("./jobs", () => ({
  dispatchReviewJob: mocks.dispatch, dispatchEnabled: mocks.enabled, verifyRunnerSecret: () => true,
}));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.findMany.mockResolvedValue([{ id: "private-job", installation: { appInstallationId: "31" } }]);
  mocks.enabled.mockReturnValue(true);
});
it("does not mark a rejected private job dispatched on retry", async () => {
  mocks.dispatch.mockRejectedValue(new Error("Only verified public repositories are supported"));
  const r = await POST(new Request("https://local.invalid", { method: "POST" }));
  expect(r.status).toBe(200);
  expect(mocks.dispatch).toHaveBeenCalledWith({ jobId: "private-job" });
  expect(mocks.update).not.toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ status: "dispatched" }),
  }));
});
it("leaves jobs alone when dispatch is disabled", async () => {
  mocks.enabled.mockReturnValue(false);
  await POST(new Request("https://local.invalid", { method: "POST" }));
  expect(mocks.dispatch).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
});
