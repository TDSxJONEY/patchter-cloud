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
              <h1 className="text-2xl font-bold">Connect the GitHub App</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Install Patchter on your GitHub account and select public repositories.
                Private repositories are not supported. Then return here and sync your installation.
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
              <p className="font-medium">What happens next</p>
              <p className="mt-1 text-muted-foreground">
                Check that your repository is active in Repositories, then open a pull request.
                Patchter reviews new PRs on active public repositories using hosted keys: up to
                {" "}{FREE_TIER_DAILY_CAP} reviews per installation per day. No API key is needed.
                You can add your own key in Settings later for up to {BYOK_DAILY_CAP_CEILING} a day.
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
