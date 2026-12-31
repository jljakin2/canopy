"use client";

import { ChevronsUpDownIcon, LogOutIcon } from "lucide-react";
import { useTransition } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { toast } from "@/components/ui/toast";

/** The workspace's name at the foot of the sidebar, and the way out. */
export function WorkspaceMenu({ workspaceName, email }: { workspaceName: string; email: string }) {
  const [signingOut, startSignOut] = useTransition();

  async function signOut() {
    const out = await fetch("/sign-out", { method: "POST" }).then(
      (response) => response.ok,
      () => false,
    );
    if (!out) {
      toast.add({ type: "error", title: "You're still signed in", description: "Check your connection and try again." });
      return;
    }
    // A full load, not the router: it drops everything this page still holds in memory.
    window.location.replace("/sign-in");
  }

  return (
    <DropdownMenu>
      <SidebarMenuButton
        render={<DropdownMenuTrigger />}
        aria-label={`${workspaceName}, workspace menu`}
        className="max-md:h-11"
      >
        <span className="min-w-0 flex-1 truncate font-medium">{workspaceName}</span>
        <ChevronsUpDownIcon aria-hidden="true" />
      </SidebarMenuButton>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">{email}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem disabled={signingOut} onClick={() => startSignOut(signOut)}>
            <LogOutIcon aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
