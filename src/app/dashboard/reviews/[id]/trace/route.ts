/** Trace download: the review's stored JSON blob as a file attachment. */
import { requireReviewAccess } from "@/lib/access";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/dashboard/reviews/[id]/trace">,
): Promise<Response> {
  const { id } = await ctx.params;
  const review = await requireReviewAccess(id);
  const filename = `patchter-trace-${review.pr.repo.fullName.replace("/", "-")}-${review.pr.number}.json`;
  return new Response(JSON.stringify(review.trace ?? {}, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
