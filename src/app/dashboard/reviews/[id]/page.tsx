/** Review detail: summary, findings table, execution trace, run metadata. */
import Link from "next/link";
import { notFound } from "next/navigation";
import { getReviewDetail } from "@/lib/queries";
import {
  Card,
  CardHeader,
  EmptyState,
  SeverityBadge,
  StatusBadge,
  Table,
  Td,
  Th,
} from "@/components/ui";

type Finding = {
  file: string;
  line: number | null;
  severity: string;
  category: string;
  message: string;
  suggested_fix: string;
  evidence: string;
};

const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"];

export default async function ReviewDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const review = await getReviewDetail(id);
  if (!review) notFound();

  const findings = (Array.isArray(review.findings) ? review.findings : []) as Finding[];
  const sorted = [...findings].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
  );
  const trace = review.trace as {
    plan?: { rationale?: string; steps?: Array<{ description: string; tool: string }> };
    steps?: Array<{ description: string; tool: string; status: string; attempts: number; error?: string }>;
    failures?: Array<{ step?: string; error?: string; reason?: string }>;
  } | null;
  const planSteps = trace?.plan?.steps ?? [];
  const stepOutcomes = trace?.steps ?? [];
  const failures = review.error ? [{ step: "run", error: review.error }] : (trace?.failures ?? []);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <Link href="/dashboard/reviews" className="text-xs text-slate-400 hover:text-slate-600">
            ← All reviews
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {review.pr.repo.fullName}#{review.pr.number}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {review.pr.title} · head <code className="font-mono text-xs">{review.pr.headSha.slice(0, 10)}</code>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={review.status} />
          <a
            href={`/dashboard/reviews/${review.id}/trace`}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Download trace
          </a>
        </div>
      </div>

      {review.summary ? (
        <Card>
          <CardHeader title="Summary" />
          <p className="px-5 py-4 text-sm leading-6 text-slate-700">{review.summary}</p>
        </Card>
      ) : null}

      <Card>
        <CardHeader title={`Findings (${sorted.length})`} />
        {sorted.length === 0 ? (
          <EmptyState>No findings recorded.</EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Severity</Th>
                <Th>File</Th>
                <Th>Line</Th>
                <Th>Category</Th>
                <Th>Issue</Th>
                <Th>Suggested fix</Th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((finding, index) => (
                <tr key={`${finding.file}-${finding.line}-${index}`}>
                  <Td>
                    <SeverityBadge severity={finding.severity} />
                  </Td>
                  <Td className="font-mono text-xs text-slate-600">{finding.file}</Td>
                  <Td className="text-slate-400">{finding.line ?? "—"}</Td>
                  <Td className="text-slate-500">{finding.category}</Td>
                  <Td className="max-w-md">
                    <div className="text-slate-800">{finding.message}</div>
                    {finding.evidence ? (
                      <div className="mt-1 truncate font-mono text-xs text-slate-400">
                        {finding.evidence}
                      </div>
                    ) : null}
                  </Td>
                  <Td className="max-w-xs text-slate-600">{finding.suggested_fix}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {(planSteps.length > 0 || stepOutcomes.length > 0) && (
        <Card>
          <CardHeader title="How this review ran" subtitle={trace?.plan?.rationale} />
          <div className="divide-y divide-slate-50">
            {(planSteps.length > 0 ? planSteps : stepOutcomes).map((step, index) => {
              const outcome = stepOutcomes[index];
              const icon =
                outcome?.status === "completed"
                  ? "✅"
                  : outcome?.status === "failed"
                    ? "❌"
                    : outcome
                      ? "⏭️"
                      : "•";
              return (
                <div key={`${step.description}-${index}`} className="px-5 py-3 text-sm">
                  <span className="mr-2">{icon}</span>
                  <code className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">
                    {step.tool}
                  </code>
                  <span className="text-slate-700">{step.description}</span>
                  {outcome && outcome.attempts > 1 ? (
                    <span className="ml-2 text-xs text-amber-600">
                      {outcome.attempts} attempts (recovered)
                    </span>
                  ) : null}
                  {outcome?.error ? (
                    <div className="ml-7 mt-1 text-xs text-rose-500">{outcome.error}</div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {failures.length > 0 && (
        <Card>
          <CardHeader title="Failures & recoveries" />
          <ul className="space-y-1 px-5 py-4 text-sm text-amber-700">
            {failures.map((failure, index) => (
              <li key={index}>
                {failure.step ?? "run"}: {failure.error ?? failure.reason}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <CardHeader title="Run metadata" />
        <dl className="grid grid-cols-2 gap-3 px-5 py-4 text-sm sm:grid-cols-4">
          <Meta label="Review id" value={review.id} mono />
          <Meta label="Provider" value={review.provider ?? "—"} mono />
          <Meta label="LLM calls" value={String(review.llmCalls)} />
          <Meta label="Tokens" value={review.tokens.toLocaleString()} />
          <Meta label="Started" value={review.startedAt?.toISOString() ?? "—"} />
          <Meta label="Finished" value={review.finishedAt?.toISOString() ?? "—"} />
        </dl>
      </Card>
    </div>
  );
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className={`mt-0.5 text-slate-700 ${mono ? "font-mono text-xs" : ""}`}>{value}</dd>
    </div>
  );
}