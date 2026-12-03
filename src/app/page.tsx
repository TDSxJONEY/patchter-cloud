/** Landing: dark hero, interactive PR simulator, bento feature grid, quickstart. */
import { GitPullRequest, KeyRound, MessagesSquare, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";
import { PrSimulator } from "./simulator/simulator";
import { io } from "next/cache";

export default async function LandingPage() {
  await io();
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  const features = [
    {
      icon: MessagesSquare,
      title: "GitHub-native by default",
      body: "Every PR gets one sticky review comment — walkthrough, changes table, severity-ranked findings. Ask @patchter anything, request a diagram, or force a re-review, right in the thread.",
    },
    {
      icon: ShieldCheck,
      title: "Zero-trust ephemeral runner",
      body: "Reviews run on GitHub Actions from a repo that holds no keys. Each job gets a single-use, 10-minute HMAC capability; the installation token exists only inside the signed manifest.",
    },
    {
      icon: KeyRound,
      title: "AES-256-GCM BYOK",
      body: "Bring your own NVIDIA or OpenRouter key. Encrypted at rest with an authenticated tag, decrypted only inside the manifest response, masked in every log line.",
    },
    {
      icon: GitPullRequest,
      title: "Full agent traceability",
      body: "Every run emits plan, tool calls, retries, replans, and failures as JSONL. Inspect the execution trace in the dashboard or download it from the PR thread.",
    },
  ];

  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* hero */}
      <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-16 pt-20 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="text-sm font-medium text-accent">Patchter Cloud 🩹</p>
          <h1 className="mt-4 text-5xl font-bold leading-[1.05] tracking-tight">
            Autonomous PR reviews
            <br />
            <span className="text-muted">that live in GitHub.</span>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-8 text-muted">
            An autonomous agent plans every review, fetches live data from your
            pull request, runs static analysis, recovers from its own failures —
            and answers questions in the thread.
          </p>
          <form
            className="mt-8"
            action={async () => {
              "use server";
              await signIn("github", { redirectTo: "/dashboard" });
            }}
          >
            <button
              type="submit"
              className="inline-flex h-11 items-center rounded-lg bg-accent px-6 text-sm font-semibold text-background transition-colors hover:bg-accent-strong"
            >
              Install on GitHub
            </button>
          </form>
          <p className="mt-4 text-xs text-muted">
            Free for public repositories · BYOK keys ·{" "}
            <a
              className="underline"
              href="https://github.com/TDSxJONEY/pr-playground/pull/1"
            >
              see a live review
            </a>
          </p>
        </div>
        <PrSimulator />
      </section>

      {/* bento features */}
      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="grid gap-4 sm:grid-cols-2">
          {features.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-xl border border-border bg-surface p-6 transition-colors hover:border-accent/40"
            >
              <Icon size={18} className="text-accent" />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* quickstart strip */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="rounded-xl border border-border bg-surface p-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            Quickstart
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {[
              ["1", "Install the GitHub App", "Authorize on your account, pick the repos to review."],
              ["2", "Add your LLM key", "BYOK in Settings — encrypted, never in logs."],
              ["3", "Open a pull request", "The review lands as one sticky comment; trace it in the dashboard."],
            ].map(([step, title, body]) => (
              <div key={step}>
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-accent/40 text-xs font-semibold text-accent">
                  {step}
                </span>
                <h3 className="mt-3 text-sm font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}