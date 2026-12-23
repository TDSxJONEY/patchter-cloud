/** Landing: top nav, dark hero, interactive PR simulator, bento, quickstart. */
import Link from "next/link";
import { GitPullRequest, KeyRound, MessagesSquare, ShieldCheck } from "lucide-react";
import { PatchMark } from "@/components/patch-mark";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";
import { PrSimulator } from "./simulator/simulator";

const NAV_LINKS = [
  { href: "#preview", label: "Preview" },
  { href: "#security", label: "Security" },
  { href: "#how", label: "How it works" },
];

export default async function LandingPage() {
  await io();
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* top navbar */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <PatchMark size={17} />
            Patchter Cloud
          </Link>
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-3 text-sm sm:gap-6">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="text-muted-foreground hover:text-foreground">
                {link.label}
              </a>
            ))}
            <form
              action={async () => {
                "use server";
                await signIn("github", { redirectTo: "/dashboard" });
              }}
            >
              <button
                type="submit"
                className="inline-flex h-8 items-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Sign in
              </button>
            </form>
          </nav>
        </div>
      </header>

      {/* hero = Preview anchor */}
      <section id="preview" className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-2 lg:items-center scroll-mt-16">
        <div>
          <p className="text-sm font-medium text-brand">Patchter Cloud</p>
          <h1 className="mt-4 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
            Autonomous PR reviews
            <br />
            <span className="text-muted-foreground">that live in GitHub.</span>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-8 text-muted-foreground">
            An autonomous agent plans every review, fetches live data from your
            pull request, runs static analysis, recovers from its own failures —
            and answers questions in the thread.
          </p>
          <p className="mt-5 max-w-md text-sm text-muted-foreground">Install on public repositories, sign in to sync, then open a pull request for your first review.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/apps/patchter-review/installations/new"
              className="inline-flex h-11 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Install GitHub App
            </a>
            <form
              action={async () => {
                "use server";
                await signIn("github", { redirectTo: "/dashboard" });
              }}
            >
              <button
                type="submit"
                className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-medium text-muted-foreground ring-1 ring-inset ring-border hover:bg-surface-raised hover:text-foreground"
              >
                Sign in to the dashboard
              </button>
            </form>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Public repositories only · 10 reviews per installation per day on Patchter&apos;s hosted keys ·
            bring your own key any time{" "}
            <a
              className="underline"
              href="https://github.com/TDSxJONEY/pr-playground/pull/1"
              target="_blank"
              rel="noreferrer"
            >
              see a live review ↗
            </a>
          </p>
        </div>
        <PrSimulator />
      </section>

      {/* bento = Security anchor */}
      <section id="security" className="mx-auto max-w-6xl px-6 pb-16 scroll-mt-16">
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              icon: MessagesSquare,
              title: "GitHub-native by default",
              body: "Every PR gets one review comment that updates in place — walkthrough, changes table, severity-ranked findings. Ask @patchter anything, request a diagram, or force a re-review, right in the thread.",
            },
            {
              icon: ShieldCheck,
              title: "Zero-trust ephemeral runner",
              body: "Reviews run on GitHub Actions from a repo that holds no keys. Each job gets a single-use, 10-minute HMAC capability; the installation token exists only inside the signed manifest.",
            },
            {
              icon: KeyRound,
              title: "Optional BYOK keys",
              body: "Reviews run on Patchter's hosted keys with no setup. When you want your own provider quota or higher limits, bring an NVIDIA or OpenRouter key — encrypted at rest, decrypted only inside the manifest, masked in every log line.",
            },
            {
              icon: GitPullRequest,
              title: "Full agent traceability",
              body: "Every run emits plan, tool calls, retries, replans, and failures as JSONL. Inspect the execution trace in the dashboard or download it from the PR thread.",
            },
          ].map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-xl border border-border bg-surface p-6 transition-colors hover:border-accent/40"
            >
              <Icon size={18} className="text-brand" />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* quickstart = How it works anchor */}
      <section id="how" className="mx-auto max-w-6xl px-6 pb-24 scroll-mt-16">
        <div className="rounded-xl border border-border bg-surface p-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Quickstart
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {[
              ["1", "Install on public repositories", "Authorize the GitHub App and select the public repositories you want reviewed. Private repositories are not supported."],
              [
                "2",
                "Sign in and sync",
                "Sign in with GitHub. If your repositories do not appear, use Sync on the onboarding page. Check they are active in Repositories.",
              ],
              [
                "3",
                "Open a pull request",
                "Open a PR on an active public repository. Patchter posts one review comment. Use @patchter review or ask a follow-up in the thread.",
              ],
            ].map(([step, title, body]) => (
              <div key={step}>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-brand/40 text-xs font-semibold text-brand">
                  {step}
                </span>
                <h3 className="mt-3 text-sm font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* footer */}
      <footer className="border-t border-border px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>Patchter Cloud autonomous PR reviews</span>
          <div className="flex gap-5">
            <a href="#preview" className="hover:text-foreground">Preview</a>
            <a href="#security" className="hover:text-foreground">Security</a>
            <a
              className="hover:text-foreground"
              href="https://github.com/TDSxJONEY/patchter-cloud"
            >
              Source
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
