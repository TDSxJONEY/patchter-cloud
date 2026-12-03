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
    error: review.error,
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
    <div className="space-y-6">
      <Link href="/dashboard/reviews" className="text-xs text-muted hover:text-foreground">
        ← All reviews
      </Link>
      <ReviewInspector review={inspectorReview} />
    </div>
  );
}