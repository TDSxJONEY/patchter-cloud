"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const SERVER_LABEL = "00:00 UTC";

function nextResetLabel(): string {
  const now = new Date();
  const reset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).format(reset);
}

const subscribe = () => () => {};
const getSnapshot = () => nextResetLabel();
const getServerSnapshot = () => SERVER_LABEL;

export function ResetTime({ className }: { className?: string }) {
  const label = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <span
      title="Resets at 00:00 UTC, shown in your time zone"
      className={cn("tabular-nums", className)}
    >
      {label}
    </span>
  );
}