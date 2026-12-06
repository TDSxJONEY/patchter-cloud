import { notFound } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import { StatStrip } from "@/components/patchter/stat-strip";
import { QuotaMeter } from "@/components/patchter/quota-meter";
import { ResetTime } from "@/components/patchter/reset-time";
import { RunRef } from "@/components/patchter/run-ref";
import { EmptyState } from "@/components/patchter/empty-state";
import { ErrorState } from "@/components/patchter/error-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { SeverityBadge } from "@/components/ui/severity-badge";
import { CommandChip } from "@/components/command-chip";
import { Button } from "@/components/ui/button";
import {
  commandFixtures,
  emptyStateFixtures,
  errorStateFixtures,
  quotaFixtures,
  runRefFixtures,
  severityFixtures,
  statStripFixtures,
  statusFixtures,
} from "./fixtures";
import { RetryButton } from "./gallery-actions";

export const dynamic = "force-dynamic";

const OVERVIEW_LINK = (
  <Button asChild>
    <Link href="/dashboard">Go to overview</Link>
  </Button>
);

export default function DevUIPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-10 p-6">
      <header className="space-y-1">
        <h1 className="text-lg font-semibold leading-6">Component gallery</h1>
        <p className="text-xs leading-4 text-muted-foreground">
          Every state of the components written for this phase. This route returns not-found outside
          development.
        </p>
      </header>

      <GallerySection title="StatStrip">
        {statStripFixtures.map((fixture) => (
          <StateRow key={fixture.name} name={fixture.name}>
            <StatStrip
              stats={fixture.stats.map((stat, index) => ({
                ...stat,
                meter:
                  index === 0 && fixture.meter ? (
                    <QuotaMeter
                      used={fixture.meter.used}
                      limit={fixture.meter.limit}
                      tier={fixture.meter.tier}
                    />
                  ) : undefined,
              }))}
            />
          </StateRow>
        ))}
      </GallerySection>

      <GallerySection title="QuotaMeter">
        {quotaFixtures.map((fixture) => (
          <StateRow key={fixture.name} name={fixture.name}>
            <div className="max-w-md">
              <QuotaMeter
                used={fixture.props.used}
                limit={fixture.props.limit}
                tier={fixture.props.tier}
              />
            </div>
          </StateRow>
        ))}
        <StateRow name="inside a StatStrip caption — see the four-cell strip above" />
      </GallerySection>

      <GallerySection title="ResetTime">
        <StateRow name="server render shows 00:00 UTC, then the viewer zone after mount">
          <p className="text-[13px] leading-5">
            Resets <ResetTime />
          </p>
        </StateRow>
        <StateRow name="standalone">
          <ResetTime className="font-mono text-xs" />
        </StateRow>
      </GallerySection>

      <GallerySection title="RunRef">
        {runRefFixtures.map((fixture) => (
          <StateRow key={fixture.name} name={fixture.name}>
            <div className="max-w-sm rounded-lg border border-border p-4">
              <RunRef {...fixture.props} />
            </div>
          </StateRow>
        ))}
      </GallerySection>

      <GallerySection title="EmptyState">
        {emptyStateFixtures.map((fixture) => (
          <StateRow key={fixture.name} name={fixture.name}>
            <div className="rounded-lg border border-border">
              <EmptyState title={fixture.props.title} action={OVERVIEW_LINK} />
            </div>
          </StateRow>
        ))}
      </GallerySection>

      <GallerySection title="ErrorState">
        {errorStateFixtures.map((fixture) => (
          <StateRow key={fixture.name} name={fixture.name}>
            <ErrorState
              cause={fixture.props.cause}
              message={fixture.props.message}
              action={<RetryButton />}
            />
          </StateRow>
        ))}
        <StateRow name="short pane width">
          <div className="max-w-xs">
            <ErrorState
              cause="This run could not be loaded."
              message="connection terminated (CONNECT_TIMEOUT) after 30000ms"
              action={<RetryButton />}
            />
          </div>
        </StateRow>
      </GallerySection>

      <GallerySection title="StatusBadge">
        <StateRow name="review statuses, job statuses, unknown value">
          <div className="flex flex-wrap items-center gap-3">
            {statusFixtures.map((status) => (
              <StatusBadge key={status} status={status} />
            ))}
          </div>
        </StateRow>
      </GallerySection>

      <GallerySection title="SeverityBadge">
        <StateRow name="known severities, unknown value">
          <div className="flex flex-wrap items-center gap-3">
            {severityFixtures.map((severity) => (
              <SeverityBadge key={severity} severity={severity} />
            ))}
          </div>
        </StateRow>
      </GallerySection>

      <GallerySection title="CommandChip">
        <StateRow name="idle — copied and failed are transient local states">
          <div className="flex flex-wrap items-center gap-2">
            {commandFixtures.map((command) => (
              <CommandChip key={command} command={command} />
            ))}
          </div>
        </StateRow>
      </GallerySection>
    </div>
  );
}

function GallerySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xs font-medium leading-4 text-faint">{title}</h2>
      <div className="space-y-3 rounded-lg border border-border p-4">{children}</div>
    </section>
  );
}

function StateRow({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs leading-4 text-faint">{name}</p>
      {children}
    </div>
  );
}