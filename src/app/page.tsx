/** Landing: sign-in entry. Server action keeps CSRF handling inside Auth.js. */
import { signIn } from "@/lib/auth";

export default function LandingPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6">
      <p className="text-sm font-medium text-sky-600">Patchter Cloud 🩹</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900">
        Autonomous PR reviews, as a service
      </h1>
      <p className="mt-4 text-slate-600">
        Install the GitHub App and every pull request gets an AI review: an
        autonomous agent plans the review, pulls live data from your PR, runs
        static analysis, recovers from its own failures, and posts one sticky
        comment — with full traceability in this dashboard.
      </p>
      <form
        className="mt-8"
        action={async () => {
          "use server";
          await signIn("github");
        }}
      >
        <button
          type="submit"
          className="inline-flex h-11 items-center rounded-lg bg-slate-900 px-5 text-sm font-medium text-white hover:bg-slate-700"
        >
          Sign in with GitHub
        </button>
      </form>
      <p className="mt-4 text-xs text-slate-400">
        Demo: see the engine review a real pull request at{" "}
        <a
          className="underline"
          href="https://github.com/TDSxJONEY/pr-playground/pull/1"
        >
          TDSxJONEY/pr-playground#1
        </a>
      </p>
    </main>
  );
}