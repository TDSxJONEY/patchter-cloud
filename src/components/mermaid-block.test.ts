import { describe, expect, it } from "vitest";
import { normalizeMermaid } from "@/components/mermaid-block";

describe("normalizeMermaid", () => {
  it("unescapes literal newlines and tabs from JSON-stringified traces", () => {
    const fromTrace = '```mermaid\\ngraph LR\\n  A[\\tClient] --> B[API]\\n```';
    expect(normalizeMermaid(fromTrace)).toBe("graph LR\n  A[\tClient] --> B[API]");
  });

  it("strips the opening ```mermaid fence and the closing fence", () => {
    const fenced = "```mermaid\nsequenceDiagram\n  Alice->>Bob: hi\n```";
    expect(normalizeMermaid(fenced)).toBe("sequenceDiagram\n  Alice->>Bob: hi");
  });

  it("strips a bare fence pair with no language tag", () => {
    expect(normalizeMermaid("```\ngraph TD\n  X --> Y\n```")).toBe("graph TD\n  X --> Y");
  });

  it("trims surrounding whitespace and collapses CRLF", () => {
    expect(normalizeMermaid("  \r\n\r\ngraph LR\r\n  A --> B\r\n\r\n  ")).toBe(
      "graph LR\n  A --> B",
    );
  });

  it("leaves an already-clean multi-line diagram untouched", () => {
    const clean = "sequenceDiagram\n  participant U as Reviewer\n  U->>W: webhook";
    expect(normalizeMermaid(clean)).toBe(clean);
  });

  it("is idempotent: normalizing twice equals normalizing once", () => {
    const raw = '```mermaid\\nflowchart TD\\n  A --> B\\n```';
    const once = normalizeMermaid(raw);
    expect(normalizeMermaid(once)).toBe(once);
    expect(once).toBe("flowchart TD\n  A --> B");
  });
});