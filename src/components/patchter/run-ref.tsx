import Link from "next/link";
import { cn } from "@/lib/utils";

export type RunRefProps = {
  prTitle: string;
  repoFullName: string;
  prNumber: number;
  href?: string;
  className?: string;
};

export function RunRef({ prTitle, repoFullName, prNumber, href, className }: RunRefProps) {
  const ref = `${repoFullName}#${prNumber}`;
  const hasTitle = prTitle.trim().length > 0;

  if (!hasTitle) {
    return (
      <span
        className={cn(
          "block w-fit max-w-full truncate font-mono text-xs leading-4 text-muted-foreground",
          className,
        )}
        title={ref}
      >
        {ref}
      </span>
    );
  }

  return (
    <div className={cn("min-w-0", className)}>
      {href ? (
        <Link
          href={href}
          className="block w-fit max-w-full truncate text-[13px] font-medium leading-5 hover:underline"
          title={prTitle}
        >
          {prTitle}
        </Link>
      ) : (
        <span
          className="block w-fit max-w-full truncate text-[13px] font-medium leading-5"
          title={prTitle}
        >
          {prTitle}
        </span>
      )}
      <span
        className="mt-0.5 block w-fit max-w-full truncate font-mono text-xs leading-4 text-muted-foreground"
        title={ref}
      >
        {ref}
      </span>
    </div>
  );
}