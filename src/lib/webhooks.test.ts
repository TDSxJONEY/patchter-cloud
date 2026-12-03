/** @patchter command parsing + self-loop guard logic (pure functions). */
import { describe, expect, it } from "vitest";

import { parsePatchterCommand } from "./webhooks";

describe("parsePatchterCommand", () => {
  it("routes a bare mention to a fresh review", () => {
    expect(parsePatchterCommand("@patchter")).toEqual({ mode: "review", question: "" });
  });

  it("routes an explicit review", () => {
    expect(parsePatchterCommand("@patchter review")).toEqual({ mode: "review", question: "" });
  });

  it("routes a diagram request", () => {
    expect(parsePatchterCommand("@patchter diagram")).toEqual({ mode: "diagram", question: "" });
  });

  it("treats everything else after the mention as the question", () => {
    expect(parsePatchterCommand("@patchter why is eval used here?")).toEqual({
      mode: "ask",
      question: "why is eval used here?",
    });
  });

  it("is case-insensitive about the mention", () => {
    expect(parsePatchterCommand("@PATCHTER diagram")).toEqual({ mode: "diagram", question: "" });
    expect(parsePatchterCommand("@PatchTer what about the tests?")?.mode).toBe("ask");
  });

  it("ignores comments that do not mention the bot", () => {
    expect(parsePatchterCommand("lgtm!")).toBeNull();
    expect(parsePatchterCommand(" @patchter nice work")).toEqual({ mode: "ask", question: "nice work" });
  });

  it("keeps multi-word questions intact", () => {
    const parsed = parsePatchterCommand("@patchter how does the new cache handle eviction?");
    expect(parsed).toEqual({
      mode: "ask",
      question: "how does the new cache handle eviction?",
    });
  });
});