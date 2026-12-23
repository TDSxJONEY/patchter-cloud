/** Onboarding: one step, no setup wall.
 *
 *  The old flow implied BYOK was a prerequisite, which contradicted the product
 *  — hosted keys dispatch reviews today. This screen asks for exactly one thing
 *  (install the GitHub App on your account) and says plainly that reviews work
 *  immediately afterwards, with BYOK offered as an optional upgrade rather than
 *  a gate. It is only reachable at zero installations; the dashboard layout
 *  redirects here in that state and away from here once one exists.
 *
 *  A Server Component: it owns the quota constants (which live behind Prisma in
 *  quota.ts) and hands the numbers to the client SyncButton as props. */

import { KeyRound } from "lucide-react";
import { BYOK_DAILY_CAP_CEILING, FREE_TIER_DAILY_CAP } from "@/lib/quota";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PatchMark } from "@/components/patch-mark";
import { SyncButton } from "./sync-button";

const INSTALL_URL = "https://github.com/apps/patchter-review/installations/new";

export default function OnboardingPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center justify-center gap-2 text-sm font-semibold">
          <PatchMark size={17} />
          Patchter Cloud
        </div>

        <Card>
          <CardContent className="space-y-6 px-6 py-7">
            <div>
              <h1 className="text-2xl font-bold">Connect GitHub App & select repositories</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Authorize the GitHub App on your account and pick the repositories to review.
                That is the only setup step — Patchter reviews every new pull request on those
                repositories immediately.
              </p>
            </div>

            <div className="space-y-3">
              <Button asChild className="w-full">
                <a href={INSTALL_URL} target="_blank" rel="noreferrer">
                  <KeyRound size={14} /> Install the GitHub App
                </a>
              </Button>

              <SyncButton />
            </div>

            <div className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm">
              <p className="font-medium">Reviews work right away</p>
              <p className="mt-1 text-muted-foreground">
                {FREE_TIER_DAILY_CAP} free reviews per installation per day run on
                Patchter&apos;s hosted keys — no API key needed. Bring your own key later in
                Settings to raise that to up to {BYOK_DAILY_CAP_CEILING} a day.
              </p>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Already connected but seeing this? Run &ldquo;I&apos;ve connected — sync now&rdquo; —
          GitHub can take a moment to register a new installation.
        </p>
      </div>
    </main>
  );
}
