/** Minimal UI kit — hand-rolled Tailwind primitives, dark obsidian theme.
 *
 * Deliberate tradeoff vs shadcn/ui: the shadcn CLI is interactive (prompts for
 * base color/theme) and its Tailwind-v4 support is still settling; ~90 lines
 * of deterministic Tailwind beats a hung CLI. Swappable later — call sites
 * only import from here.
 *
 * Every color reads from the globals.css theme tokens (--surface, --border,
 * --muted, --foreground, --accent…), so the kit is dark-first and the theme
 * has a single source of truth.
 */

import type { ReactNode } from "react";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function Card({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div
      id={id}
      className={cn(
        "rounded-xl border border-border bg-surface shadow-sm shadow-black/20 scroll-mt-16",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

type BadgeTone = "green" | "amber" | "red" | "slate" | "blue" | "outline";

const BADGE_TONES: Record<BadgeTone, string> = {
  green: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/25",
  amber: "bg-amber-500/10 text-amber-300 ring-amber-500/25",
  red: "bg-rose-500/10 text-rose-300 ring-rose-500/25",
  slate: "bg-zinc-500/10 text-zinc-300 ring-zinc-500/25",
  blue: "bg-sky-500/10 text-sky-300 ring-sky-500/25",
  outline: "bg-transparent text-muted ring-zinc-600",
};

export function Badge({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: BadgeTone;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        BADGE_TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

const SEVERITY_TONES: Record<string, BadgeTone> = {
  critical: "red",
  high: "red",
  medium: "amber",
  low: "amber",
  info: "slate",
};

export function SeverityBadge({ severity }: { severity: string }) {
  return <Badge tone={SEVERITY_TONES[severity] ?? "slate"}>{severity}</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  const tone: BadgeTone =
    status === "success"
      ? "green"
      : status === "partial"
        ? "amber"
        : status === "failed"
          ? "red"
          : "slate";
  return <Badge tone={tone}>{status}</Badge>;
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children }: { children?: ReactNode }) {
  return (
    <th className="border-b border-border px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return <td className={cn("border-b border-border/60 px-5 py-3", className)}>{children}</td>;
}

export function Button({
  children,
  type = "button",
  tone = "primary",
  className,
}: {
  children: ReactNode;
  type?: "button" | "submit";
  tone?: "primary" | "ghost";
  className?: string;
}) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition-colors",
        tone === "primary"
          ? "bg-accent text-background hover:bg-accent-strong"
          : "text-muted ring-1 ring-inset ring-border hover:bg-surface-raised hover:text-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Compact text link-style action used inside dense table rows. */
export function RowAction({
  children,
  href,
  className,
}: {
  children: ReactNode;
  href?: string;
  className?: string;
}) {
  const classes = cn(
    "inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-surface-raised",
    className,
  );
  if (href) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={classes}>
      {children}
    </button>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="px-5 py-10 text-center text-sm text-muted">{children}</div>
  );
}