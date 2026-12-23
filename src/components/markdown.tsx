"use client";

/** GitHub-style Markdown rendering for reviews, walkthroughs, and answers.
 *
 * Reviews and @patchter replies are Markdown documents. Raw strings in a dark
 * dashboard read as a bug; this renders them the way GitHub would — tables
 * with borders and header treatment, real headings, styled code, Mermaid
 * fences intercepted into the diagram renderer. */

import ReactMarkdown from "react-markdown";
import type { ReactNode } from "react";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";
import { MermaidBlock } from "./mermaid-block";

/** Pull ```mermaid fences out of a Markdown document and render the rest. */
function splitMermaid(markdown: string): Array<{ type: "md"; content: string } | { type: "mermaid"; content: string }> {
  const parts: Array<{ type: "md"; content: string } | { type: "mermaid"; content: string }> = [];
  const fence = /```mermaid\s*\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(markdown)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "md", content: markdown.slice(lastIndex, match.index) });
    }
    parts.push({ type: "mermaid", content: match[1].trim() });
    lastIndex = fence.lastIndex;
  }
  if (lastIndex < markdown.length) {
    parts.push({ type: "md", content: markdown.slice(lastIndex) });
  }
  return parts.filter((part) => part.content.trim().length > 0);
}

const components = {
  h2: ({ children }: { children?: ReactNode }) => (
    <h2 className="mt-5 border-b border-border pb-1.5 text-base font-semibold text-foreground first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }: { children?: ReactNode }) => (
    <h3 className="mt-4 text-sm font-semibold text-foreground">{children}</h3>
  ),
  p: ({ children }: { children?: ReactNode }) => (
    <p className="my-2.5 text-sm leading-7 text-foreground">{children}</p>
  ),
  ul: ({ children }: { children?: ReactNode }) => (
    <ul className="my-2 list-disc space-y-1 pl-5 text-sm leading-7 text-foreground marker:text-muted-foreground">
      {children}
    </ul>
  ),
  ol: ({ children }: { children?: ReactNode }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 text-sm leading-7 text-foreground marker:text-muted-foreground">
      {children}
    </ol>
  ),
  li: ({ children }: { children?: ReactNode }) => <li className="text-sm">{children}</li>,
  a: ({ href, children }: { href?: string; children?: ReactNode }) => (
    <a href={href} className="text-info underline-offset-4 hover:text-foreground hover:underline" target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
  strong: ({ children }: { children?: ReactNode }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  code: ({ children, className }: { children?: ReactNode; className?: string }) => {
    // inline code (no language class) reads as a chip; fenced blocks carry
    // their own recessed surface so code is visually separated from prose
    const isBlock = Boolean(className);
    if (!isBlock) {
      return (
        <code className="rounded bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-foreground">
          {children}
        </code>
      );
    }
    return (
      <code
        className={cn(
          "block overflow-x-auto rounded-md border border-border bg-card p-3 font-mono text-xs text-foreground",
          className,
        )}
      >
        {children}
      </code>
    );
  },
  pre: ({ children }: { children?: ReactNode }) => (
    <pre className="my-3.5 overflow-x-auto bg-transparent p-0">{children}</pre>
  ),
  table: ({ children }: { children?: ReactNode }) => (
    <div className="my-3.5 overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }: { children?: ReactNode }) => (
    <thead className="border-b border-border bg-surface-raised">{children}</thead>
  ),
  th: ({ children }: { children?: ReactNode }) => (
    <th className="px-3.5 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </th>
  ),
  td: ({ children }: { children?: ReactNode }) => (
    <td className="border-t border-border/60 px-3.5 py-2.5 align-top text-foreground">{children}</td>
  ),
  blockquote: ({ children }: { children?: ReactNode }) => (
    <blockquote className="my-3 border-l-2 border-accent/50 pl-4 text-sm text-muted-foreground italic">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-4 border-border" />,
};

export function Markdown({ content, className }: { content: string; className?: string }) {
  const parts = splitMermaid(content);
  return (
    <div className={cn("space-y-1", className)}>
      {parts.map((part, index) =>
        part.type === "mermaid" ? (
          <MermaidBlock key={`mmd-${index}`} code={part.content} className="my-3.5" />
        ) : (
          <ReactMarkdown key={`md-${index}`} remarkPlugins={[remarkGfm]} components={components}>
            {part.content}
          </ReactMarkdown>
        ),
      )}
    </div>
  );
}
