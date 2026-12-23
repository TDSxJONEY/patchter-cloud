"use client";

import { LogOut } from "lucide-react";
import { signOutAction } from "@/lib/actions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export function SignOutMenuItem() {
  return (
    <DropdownMenuItem asChild onSelect={(event) => event.preventDefault()}>
      <form action={signOutAction}>
        <button type="submit" className="flex w-full items-center gap-2 text-left">
          <LogOut className="size-4" />
          Sign out
        </button>
      </form>
    </DropdownMenuItem>
  );
}
