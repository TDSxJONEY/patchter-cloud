"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/patchter/error-state";

export default function ReviewDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      cause="This run could not be loaded."
      message={error.message}
      action={
        <Button onClick={reset}>Try again</Button>
      }
    />
  );
}