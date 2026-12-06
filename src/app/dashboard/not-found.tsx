import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/patchter/empty-state";

export default function DashboardNotFound() {
  return (
    <EmptyState
      title="That page does not exist."
      action={
        <Button asChild>
          <Link href="/dashboard">Go to overview</Link>
        </Button>
      }
    />
  );
}