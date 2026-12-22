import { describe, expect, it, vi } from "vitest";
import { listUserInstallations } from "./app";

describe("listUserInstallations", () => {
  it("collects every page of user installations", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: index + 1,
      account: { login: `account-${index + 1}` },
      repository_selection: "selected",
    }));
    const secondPage = [{
      id: 101,
      account: { login: "account-101" },
      repository_selection: "all",
    }];
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ installations: firstPage }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ installations: secondPage }) });
    vi.stubGlobal("fetch", fetchMock);

    await expect(listUserInstallations("oauth-token")).resolves.toEqual([
      ...firstPage,
      ...secondPage,
    ]);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://api.github.com/user/installations?per_page=100&page=1",
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: "Bearer oauth-token" }) }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.github.com/user/installations?per_page=100&page=2",
      expect.anything(),
    );
    vi.unstubAllGlobals();
  });
});
