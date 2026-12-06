/** Review detail: thin server shell feeding the client Inspector. */
import Link from "next/link";
import { notFound } from "next/navigation";
import { getReviewDetail } from "@/lib/queries";
import { ReviewInspector, type InspectorReview } from "./inspector";

export default async function ReviewDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const review = await getReviewDetail(id);
  if (!review) notFound();

  const trace = review.trace as InspectorReview["trace"] | null;
  const inspectorReview: InspectorReview = {
    id: review.id,
    status: review.status,
    trigger: review.trigger,
    mode: review.mode,
    summary: review.summary,
    question: review.job?.question ?? null,
    // The Overview's blocked feed shows the Job's reason (dispatchOrBlock and
    // the sweeper both write it there), so a row that links here must find the
    // same reason on this screen — otherwise the user is told why a run died
    // on one page and sent to another that cannot say it. Review.error wins
    // when both exist: it is the run's own outcome, Job.error the gate's.
    error: review.error ?? review.job?.error ?? null,
    provider: review.provider,
    llmCalls: review.llmCalls,
    tokens: review.tokens,
    startedAt: review.startedAt,
    finishedAt: review.finishedAt,
    repoFullName: review.pr.repo.fullName,
    prNumber: review.pr.number,
    prTitle: review.pr.title,
    prHeadSha: review.pr.headSha,
    findings: Array.isArray(review.findings)
      ? (review.findings as InspectorReview["findings"])
      : [],
    trace,
  };

  return (
    <div className="space-y-4">
      <Link
        href="/dashboard/reviews"
        className="inline-flex text-xs leading-4 text-muted-foreground transition-colors duration-120 hover:text-foreground"
      >
        ← All runs
      </Link>
      <ReviewInspector review={inspectorReview} />
    </div>
  );
}