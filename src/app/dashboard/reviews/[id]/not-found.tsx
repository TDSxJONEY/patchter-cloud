import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/patchter/empty-state";

export default function ReviewDetailNotFound() {
  return (
    <EmptyState
      title="We could not find that run."
      action={
        <Button asChild>
          <Link href="/dashboard/reviews">Back to runs</Link>
        </Button>
      }
    />
  );
}